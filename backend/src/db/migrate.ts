// Aplica as migrations de drizzle/ com log detalhado (o `drizzle-kit migrate` engole o erro do Postgres).
// Uso: `bun run db:migrate`. Lê só DATABASE_URL do .env, mostra aplicadas/pendentes, progresso e o erro completo se falhar.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { drizzle } from 'drizzle-orm/postgres-js'
import { migrate } from 'drizzle-orm/postgres-js/migrator'
import postgres from 'postgres'
import { env } from '../lib/env'
import { closeRabbit, createConsumerChannel } from '../lib/infra/rabbitmq'
import { assertCdrTopology } from '../modules/cdrs/cdrs.queue'
import { assertReloadTopology } from '../modules/kamailio/kamailio.topology'

const MIGRATIONS_FOLDER = join(import.meta.dir, '../../drizzle')

type JournalEntry = { idx: number; when: number; tag: string }

let url: string
try {
    url = env.DATABASE_URL
} catch {
    console.error('✖ DATABASE_URL ausente ou inválida (copie .env.example para .env)')
    process.exit(1)
}

// Nunca imprime a senha.
const maskUrl = (raw: string) => {
    try {
        const parsed = new URL(raw)
        if (parsed.password) parsed.password = '***'
        return parsed.toString()
    } catch {
        return '(DATABASE_URL inválida)'
    }
}

// Mostra todos os campos úteis do erro do Postgres, descendo pela cadeia de `cause` (DrizzleQueryError embrulha o original).
const printError = (error: unknown) => {
    let current: unknown = error
    let depth = 0
    while (current && depth < 5) {
        const err = current as Record<string, unknown> & Error
        const prefix = depth === 0 ? '✖' : '  ↳ causa:'
        console.error(`${prefix} ${err.name ?? 'Error'}: ${err.message ?? String(current)}`)
        for (const field of [
            'code',
            'severity',
            'detail',
            'hint',
            'where',
            'position',
            'schema_name',
            'table_name',
            'column_name',
            'constraint_name',
            'routine',
        ]) {
            if (err[field] !== undefined && err[field] !== '') console.error(`    ${field}: ${err[field]}`)
        }
        if (typeof err.query === 'string') console.error(`    query: ${err.query.trim().slice(0, 2000)}`)
        current = err.cause
        depth++
    }
}

const journal = JSON.parse(readFileSync(join(MIGRATIONS_FOLDER, 'meta/_journal.json'), 'utf8')) as {
    entries: JournalEntry[]
}

const client = postgres(url, {
    max: 1,
    connect_timeout: 10,
    onnotice: (notice) => console.log(`  · notice: ${notice.message}`),
})

const startedAt = performance.now()
let exitCode = 0

try {
    console.log(`→ Banco: ${maskUrl(url)}`)
    const [info] = await client`select current_database() as db, current_user as "user", version() as version`
    console.log(
        `✔ Conectado em "${info?.db}" como "${info?.user}" (${String(info?.version).split(' ').slice(0, 2).join(' ')})`,
    )

    // Mesmo critério do migrator do drizzle: aplica o que tiver `when` maior que o último `created_at` registrado.
    const [table] = await client`select to_regclass('drizzle.__drizzle_migrations') as name`
    const last = table?.name
        ? await client`select created_at from drizzle.__drizzle_migrations order by created_at desc limit 1`
        : []
    const lastAppliedAt = last[0] ? Number(last[0].created_at) : 0
    const applied = journal.entries.filter((entry) => entry.when <= lastAppliedAt)
    const pending = journal.entries.filter((entry) => entry.when > lastAppliedAt)

    console.log(
        `→ Migrations: ${journal.entries.length} no total, ${applied.length} já aplicada(s), ${pending.length} pendente(s)`,
    )
    for (const entry of applied) console.log(`  ✔ ${entry.tag} (aplicada)`)
    for (const entry of pending) console.log(`  ○ ${entry.tag} (pendente)`)

    if (pending.length === 0) {
        console.log('✔ Nada pra aplicar, banco já está atualizado.')
    } else {
        console.log('→ Aplicando (tudo numa transaction: se uma falhar, nenhuma fica aplicada)...')
        await migrate(drizzle(client), { migrationsFolder: MIGRATIONS_FOLDER })
        const seconds = ((performance.now() - startedAt) / 1000).toFixed(2)
        console.log(`✔ ${pending.length} migration(s) aplicada(s) em ${seconds}s:`)
        for (const entry of pending) console.log(`  ✔ ${entry.tag}`)
    }
} catch (error) {
    console.error('\nFalha ao aplicar migrations:')
    printError(error)
    exitCode = 1
} finally {
    await client.end({ timeout: 5 })
}

// Filas declaradas no deploy, antes de o Kamailio subir: ele publica o CDR sem confirmação, e sem fila ligada ao exchange
// a mensagem some (ADR-0015). Idempotente. Sem RABBITMQ_URL (dev sem broker) ou com o broker fora, só avisa: o worker
// declara de novo no boot.
if (exitCode === 0 && process.env.RABBITMQ_URL) {
    try {
        const channel = await createConsumerChannel()
        await assertReloadTopology(channel)
        await assertCdrTopology(channel)
        console.log('✔ Filas do RabbitMQ declaradas (kamailio-reload, cdr-insert).')
    } catch (error) {
        console.warn(`! Não consegui declarar as filas do RabbitMQ (o worker declara no boot): ${String(error)}`)
    } finally {
        await closeRabbit()
    }
}

process.exit(exitCode)

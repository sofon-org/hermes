// Backup e restauração do sistema inteiro: pg_dump (formato custom) cifrado para baixar, e pg_restore de um arquivo desses
// em sistema vazio. Os binários vêm do PATH (imagem de produção instala postgresql18-client) ou de PG_BIN_DIR.
import { type ChildProcess, spawn } from 'node:child_process'
import { createWriteStream } from 'node:fs'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { count } from 'drizzle-orm'
import { redis } from '../../cache/redis-client'
import { db } from '../../db/client'
import { tenants } from '../../db/schema'
import { env } from '../../lib/env'
import { AppError } from '../../lib/errors'
import { logger } from '../../lib/logging/logger'
import { requestReload } from '../kamailio/kamailio.publisher'
import { RELOAD_TARGETS } from '../kamailio/kamailio.targets'
import { createEncryptStream, decryptFile } from './system.crypto'

const bin = (name: string) => (env.PG_BIN_DIR ? join(env.PG_BIN_DIR, name) : name)

// Só uma operação por vez no processo: dump e restore juntos disputam o banco e o disco.
let busy = false
const acquire = () => {
    if (busy) throw new AppError('Já existe um export ou import em andamento', 409)
    busy = true
}
const release = () => {
    busy = false
}

export const isSystemEmpty = async () => {
    const [row] = await db.select({ total: count() }).from(tenants)
    return (row?.total ?? 0) === 0
}

export const getStatus = async () => ({ empty: await isSystemEmpty(), busy })

// Conexão por variáveis PG*: a senha do banco nunca vai em argumento (apareceria no `ps` do servidor).
const pgEnv = () => {
    const url = new URL(env.DATABASE_URL)
    return {
        ...process.env,
        PGHOST: url.hostname,
        PGPORT: url.port || '5432',
        PGUSER: decodeURIComponent(url.username),
        PGPASSWORD: decodeURIComponent(url.password),
        PGDATABASE: decodeURIComponent(url.pathname.slice(1)),
    }
}
// stdout só interessa no dump (é o arquivo); no restore ninguém lê, e deixar em pipe travaria o processo com a listagem grande.
const spawnPg = (name: string, args: string[], stdout: 'pipe' | 'ignore' = 'pipe'): ChildProcess =>
    spawn(bin(name), args, { env: pgEnv(), stdio: ['ignore', stdout, 'pipe'] })

const collectStderr = (child: ChildProcess) => {
    let text = ''
    child.stderr?.on('data', (chunk) => {
        if (text.length < 4000) text += chunk.toString()
    })
    return () => text.trim()
}

const exited = (child: ChildProcess) =>
    new Promise<number>((resolve, reject) => {
        child.once('error', reject)
        child.once('close', (code) => resolve(code ?? 1))
    })

const missingBinary = (error: unknown, name: string) =>
    (error as NodeJS.ErrnoException)?.code === 'ENOENT'
        ? new AppError(`${name} não encontrado no servidor (instale o postgresql-client ou defina PG_BIN_DIR)`, 500)
        : error

// Stream cifrado do dump, pronto para a resposta HTTP. O lock só solta quando o stream termina ou falha.
export const createExportStream = async (password: string): Promise<Readable> => {
    acquire()
    try {
        const child = spawnPg('pg_dump', ['--format=custom', '--compress=6', '--no-owner', '--no-privileges'])
        const stderr = collectStderr(child)
        const failed = new Promise<never>((_, reject) => {
            child.once('error', (error) => reject(missingBinary(error, 'pg_dump')))
        })
        // erro de spawn (binário ausente) chega antes de qualquer dado: aborta com a mensagem certa
        await Promise.race([failed, new Promise((resolve) => setTimeout(resolve, 150))])
        const encrypt = await createEncryptStream(password)
        const out = child.stdout?.pipe(encrypt)
        if (!out) throw new AppError('Falha ao iniciar o pg_dump', 500)
        void exited(child).then((code) => {
            if (code !== 0) {
                logger.error({ event: 'system.export_failed', code, stderr: stderr() })
                encrypt.destroy(new Error('pg_dump falhou'))
            }
        })
        encrypt.once('close', release)
        return encrypt
    } catch (error) {
        release()
        throw error
    }
}

const runPg = async (name: string, args: string[]) => {
    const child = spawnPg(name, args, 'ignore')
    const stderr = collectStderr(child)
    let code: number
    try {
        code = await exited(child)
    } catch (error) {
        throw missingBinary(error, name)
    }
    return { code, stderr: stderr() }
}

// Recria os schemas antes de carregar o dump. `pg_restore --clean` não consegue limpar tabela particionada (cdrs), então o
// dump vira SQL puro e roda no psql junto com este preâmbulo, tudo numa transação só.
const RESET_SQL =
    'DROP SCHEMA IF EXISTS drizzle CASCADE;\nDROP SCHEMA IF EXISTS public CASCADE;\nCREATE SCHEMA public;\n'

// Depois de restaurar: migrations pendentes (backup de versão antiga), sessões e caches limpos, Kamailio recarrega tudo.
const finishRestore = async () => {
    const migrate = spawn(process.execPath, ['src/db/migrate.ts'], { stdio: 'ignore', env: process.env })
    const migrateCode = await exited(migrate)
    if (migrateCode !== 0) logger.error({ event: 'system.import_migrate_failed', code: migrateCode })
    // sessões e cache de usuário vinham da base antiga: todo mundo entra de novo
    for (const pattern of ['auth:*', 'users:auth:*', 'hermes:*']) {
        for await (const keys of redis.scanIterator({ MATCH: pattern, COUNT: 200 })) {
            if (keys.length) await redis.del(keys)
        }
    }
    await requestReload(...RELOAD_TARGETS)
    return migrateCode === 0
}

// Recebe o arquivo cifrado (stream do corpo da requisição), confere a senha, valida o dump e restaura em transação única.
export const importBackup = async (body: Readable, password: string) => {
    acquire()
    const dir = await mkdtemp(join(tmpdir(), 'hermes-import-'))
    const encrypted = join(dir, 'upload.bin')
    const plain = join(dir, 'backup.dump')
    try {
        if (!(await isSystemEmpty())) {
            throw new AppError('Só é possível importar em sistema vazio: já existem empresas cadastradas', 409)
        }
        await pipeline(body, createWriteStream(encrypted))
        await decryptFile(encrypted, plain, password)
        await rm(encrypted, { force: true })

        const listing = await runPg('pg_restore', ['--list', plain])
        if (listing.code !== 0) throw new AppError('O arquivo não é um backup do Hermes válido', 400)

        const script = join(dir, 'restore.sql')
        const reset = join(dir, 'reset.sql')
        await writeFile(reset, RESET_SQL)
        const render = await runPg('pg_restore', ['--no-owner', '--no-privileges', `--file=${script}`, plain])
        if (render.code !== 0) {
            logger.error({ event: 'system.import_render_failed', code: render.code, stderr: render.stderr })
            throw new AppError('Não foi possível ler o backup. Veja o log do servidor.', 400)
        }

        // transação única e para no primeiro erro: ou restaura tudo ou o banco fica como estava
        const restore = await runPg('psql', [
            '--single-transaction',
            '--set=ON_ERROR_STOP=1',
            '--quiet',
            '--file',
            reset,
            '--file',
            script,
        ])
        if (restore.code !== 0) {
            logger.error({ event: 'system.import_failed', code: restore.code, stderr: restore.stderr })
            throw new AppError('A restauração falhou e o banco foi mantido como estava. Veja o log do servidor.', 500)
        }
        const migrated = await finishRestore()
        logger.warn({ event: 'system.import_done', migrated })
        return { migrated }
    } finally {
        await rm(dir, { recursive: true, force: true })
        release()
    }
}

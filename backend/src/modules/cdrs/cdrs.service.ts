// Consulta do CDR. Membros de tenant veem só o próprio (o filtro de tenant é forçado); super_admin filtra por qualquer um.
import { Readable } from 'node:stream'
import { and, count, desc, eq, gte, inArray, isNotNull, isNull, like, lt, or, type SQL, sql } from 'drizzle-orm'
import { db } from '../../db/client'
import { cdrs } from '../../db/external/cdrs'
import { tenants, trunkRates, trunks } from '../../db/schema'
import { type Actor, assertTenantAccess, isSuperAdmin } from '../../lib/domain/roles'
import { loadScope, type UserScope } from '../../lib/domain/scope'
import { DEFAULT_TIMEZONE } from '../../lib/domain/timezone'
import type { Locale } from '../../lib/locale'
import { pageWindow, paginate } from '../../lib/pagination'
import { escapeLike } from '../../lib/sql'
import { indexRates, type Rate, rateOfCdr } from '../trunk-rates/trunk-rates.cost'
import { csvHeader, csvLine } from './cdrs.csv'
import { buildPdf, type ReportCdr, streamXlsx } from './cdrs.report'
import { type CdrFilters, type ExportCdrsQuery, type ListCdrsQuery, PDF_MAX_ROWS } from './schemas/cdr.schema'

type CdrRow = typeof cdrs.$inferSelect

// Tarifas dos troncos que aparecem nos registros, indexadas por tronco e prefixo (uma consulta por página ou exportação).
const loadRates = async (rows: CdrRow[]) => {
    const trunkIds = [...new Set(rows.filter((row) => row.direction === 'outbound').map((row) => row.trunkId))].filter(
        (id): id is string => id !== null,
    )
    const byTrunk = new Map<string, Rate[]>()
    if (trunkIds.length === 0) return new Map<string, Map<string, Rate>>()
    const rates = await db.select().from(trunkRates).where(inArray(trunkRates.trunkId, trunkIds))
    for (const rate of rates)
        byTrunk.set(rate.trunkId, [
            ...(byTrunk.get(rate.trunkId) ?? []),
            {
                prefix: rate.prefix,
                costPerMinute: Number(rate.costPerMinute),
                connectionFee: Number(rate.connectionFee),
                minSeconds: rate.minSeconds,
                incrementSeconds: rate.incrementSeconds,
            },
        ])
    return new Map([...byTrunk].map(([trunkId, list]) => [trunkId, indexRates(list)]))
}

// Custo estimado na leitura (não é coluna do CDR): usa a tarifa de hoje, então muda se a tarifa mudar depois da chamada.
// Tronco, IP que recusou, tarifa e custo são da operadora e do provedor: só super_admin vê, a empresa cliente não.
const toPublic = (row: CdrRow, ratesByTrunk: Awaited<ReturnType<typeof loadRates>>, internal: boolean) => ({
    ...row,
    ...(internal
        ? rateOfCdr(row, ratesByTrunk)
        : { trunkId: null, rejectIp: null, estimatedCost: null, appliedRate: null }),
    startedAt: row.startedAt.toISOString(),
    answeredAt: row.answeredAt?.toISOString() ?? null,
    endedAt: row.endedAt.toISOString(),
})

export const buildCdrWhere = (actor: Actor, filters: CdrFilters, scope: UserScope | null = null) => {
    const conditions: SQL[] = [gte(cdrs.startedAt, filters.from), lt(cdrs.startedAt, filters.to)]
    // outro tenant é 404, como no resto da API
    if (filters.tenantId) assertTenantAccess(actor, filters.tenantId)
    const tenantId = isSuperAdmin(actor) ? filters.tenantId : (actor.tenantId ?? '')
    if (tenantId) conditions.push(eq(cdrs.tenantId, tenantId))
    // usuário restrito: chamadas das contas atribuídas ou dos DIDs atribuídos; lista vazia não vê nada
    if (scope) {
        const parts: SQL[] = []
        if (scope.sipAccountIds.length) parts.push(inArray(cdrs.sipAccountId, scope.sipAccountIds))
        if (scope.didNumbers.length) parts.push(inArray(cdrs.did, scope.didNumbers))
        conditions.push(parts.length ? (or(...parts) as SQL) : sql`false`)
    }
    if (filters.sipAccountId) conditions.push(eq(cdrs.sipAccountId, filters.sipAccountId))
    if (filters.trunkId) conditions.push(eq(cdrs.trunkId, filters.trunkId))
    if (filters.direction) conditions.push(eq(cdrs.direction, filters.direction))
    if (filters.answered !== undefined)
        conditions.push(filters.answered ? isNotNull(cdrs.answeredAt) : isNull(cdrs.answeredAt))
    if (filters.sipCode) conditions.push(eq(cdrs.sipCode, filters.sipCode))
    if (filters.number) {
        const pattern = `%${escapeLike(filters.number.replace(/^\+/, ''))}%`
        conditions.push(or(like(cdrs.src, pattern), like(cdrs.dst, pattern), like(cdrs.did, pattern)) as SQL)
    }
    return and(...conditions)
}

// Até 48 h o gráfico usa baldes de hora; acima disso, de dia no fuso do provedor (o dia do gráfico é o dia da operação).
const HOURLY_MAX_MS = 48 * 3_600_000

export const cdrTimeseries = async (actor: Actor, filters: CdrFilters) => {
    const where = buildCdrWhere(actor, filters, await loadScope(actor))
    const bucket = filters.to.getTime() - filters.from.getTime() <= HOURLY_MAX_MS ? 'hour' : 'day'
    // literais (não parâmetros): com `$n` diferentes no select e no group by o Postgres vê expressões distintas
    const tz = sql.raw(`'${DEFAULT_TIMEZONE}'`)
    const at = sql<Date>`date_trunc(${sql.raw(`'${bucket}'`)}, ${cdrs.startedAt} at time zone ${tz}) at time zone ${tz}`
    const rows = await db
        .select({
            at,
            answered: sql<number>`count(${cdrs.answeredAt})::int`,
            failed: sql<number>`count(*) filter (where ${cdrs.answeredAt} is null)::int`,
        })
        .from(cdrs)
        .where(where)
        .groupBy(at)
        .orderBy(at)
    return {
        bucket,
        points: rows.map((row) => ({ at: new Date(row.at).toISOString(), answered: row.answered, failed: row.failed })),
    } as const
}

// Empresas que mais chamaram no período (mesmos filtros da listagem). Chamada sem empresa identificada fica de fora.
export const TOP_TENANTS = 5

export const topTenants = async (actor: Actor, filters: CdrFilters) => {
    const where = buildCdrWhere(actor, filters, await loadScope(actor))
    const total = sql<number>`count(*)::int`
    const rows = await db
        .select({
            tenantId: cdrs.tenantId,
            name: tenants.name,
            total,
            answered: sql<number>`count(${cdrs.answeredAt})::int`,
            failed: sql<number>`count(*) filter (where ${cdrs.answeredAt} is null)::int`,
        })
        .from(cdrs)
        .innerJoin(tenants, eq(tenants.id, cdrs.tenantId))
        .where(where)
        .groupBy(cdrs.tenantId, tenants.name)
        .orderBy(desc(total), tenants.name)
        .limit(TOP_TENANTS)
    return { tenants: rows.map((row) => ({ ...row, tenantId: row.tenantId as string })) }
}

// Contar um período inteiro a cada página custa um scan do intervalo (centenas de ms com milhões de linhas, segundos com
// dezenas de milhões). O total para de contar em COUNT_CAP: acima disso a tela mostra "10.000+" e quem precisa de tudo exporta o CSV.
export const COUNT_CAP = 10_000

export const listCdrs = async (actor: Actor, query: ListCdrsQuery) => {
    const where = buildCdrWhere(actor, query, await loadScope(actor))
    const window = pageWindow(query)
    const page = await paginate(
        db
            .select()
            .from(cdrs)
            .where(where)
            .orderBy(desc(cdrs.startedAt), desc(cdrs.id))
            .limit(window.take)
            .offset(window.skip),
        db.select({ total: count() }).from(
            db
                .select({ one: sql`1` })
                .from(cdrs)
                .where(where)
                .limit(COUNT_CAP + 1)
                .as('capped'),
        ),
        window,
    )
    const totalCapped = page.total > COUNT_CAP
    const ratesByTrunk = isSuperAdmin(actor) ? await loadRates(page.records) : new Map()
    return {
        ...page,
        total: Math.min(page.total, COUNT_CAP),
        totalCapped,
        records: page.records.map((row) => toPublic(row, ratesByTrunk, isSuperAdmin(actor))),
    }
}

// Fuso do relatório: o da empresa (a do usuário no portal, ou a filtrada pelo provedor); sem empresa, o padrão.
const reportTimeZone = async (actor: Actor, filters: CdrFilters) => {
    const tenantId = isSuperAdmin(actor) ? filters.tenantId : actor.tenantId
    if (!tenantId) return DEFAULT_TIMEZONE
    const [row] = await db.select({ timezone: tenants.timezone }).from(tenants).where(eq(tenants.id, tenantId)).limit(1)
    return row?.timezone ?? DEFAULT_TIMEZONE
}

export type CdrExport = { body: string | Buffer | Readable; contentType: string; filename: string }

const BATCH_SIZE = 2000

// Lê o CDR em lotes por cursor (keyset em started_at e id, a mesma ordem do índice): memória constante, sem OFFSET.
async function* cdrBatches(where: SQL | undefined): AsyncGenerator<CdrRow[]> {
    let last: CdrRow | undefined
    while (true) {
        const after = last
            ? or(lt(cdrs.startedAt, last.startedAt), and(eq(cdrs.startedAt, last.startedAt), lt(cdrs.id, last.id)))
            : undefined
        const rows = await db
            .select()
            .from(cdrs)
            .where(and(where, after))
            .orderBy(desc(cdrs.startedAt), desc(cdrs.id))
            .limit(BATCH_SIZE)
        if (rows.length === 0) return
        yield rows
        if (rows.length < BATCH_SIZE) return
        last = rows.at(-1)
    }
}

// Nomes de empresa e tronco já vistos nos lotes anteriores (poucos): cada lote só consulta os que faltam.
const nameCache = (internal: boolean) => {
    const tenantNames = new Map<string, string>()
    const trunkNames = new Map<string, string>()
    return async (rows: CdrRow[]) => {
        const missing = (ids: (string | null)[], known: Map<string, string>) => [
            ...new Set(ids.filter((id): id is string => id !== null && !known.has(id))),
        ]
        const tenantIds = missing(
            rows.map((row) => row.tenantId),
            tenantNames,
        )
        const trunkIds = internal
            ? missing(
                  rows.map((row) => row.trunkId),
                  trunkNames,
              )
            : []
        const [tenantRows, trunkRows] = await Promise.all([
            tenantIds.length
                ? db.select({ id: tenants.id, name: tenants.name }).from(tenants).where(inArray(tenants.id, tenantIds))
                : [],
            trunkIds.length
                ? db.select({ id: trunks.id, name: trunks.name }).from(trunks).where(inArray(trunks.id, trunkIds))
                : [],
        ])
        for (const row of tenantRows) tenantNames.set(row.id, row.name)
        for (const row of trunkRows) trunkNames.set(row.id, row.name)
        return { tenants: tenantNames, trunks: trunkNames }
    }
}

async function* csvChunks(where: SQL | undefined, internal: boolean) {
    yield `\uFEFF${csvHeader}`
    for await (const rows of cdrBatches(where)) {
        const ratesByTrunk = internal ? await loadRates(rows) : new Map()
        yield `\n${rows.map((row) => csvLine(toPublic(row, ratesByTrunk, internal))).join('\n')}`
    }
}

async function* reportBatches(where: SQL | undefined, internal: boolean, limit = Number.POSITIVE_INFINITY) {
    const namesOf = nameCache(internal)
    let sent = 0
    for await (const rows of cdrBatches(where)) {
        const part = rows.slice(0, limit - sent)
        const ratesByTrunk = internal ? await loadRates(part) : new Map()
        const names = await namesOf(part)
        yield part.map((row): ReportCdr => {
            const publicRow = toPublic(row, ratesByTrunk, internal)
            return {
                startedAt: row.startedAt,
                direction: row.direction,
                tenantName: names.tenants.get(row.tenantId ?? '') ?? null,
                src: row.src,
                dst: row.dst,
                did: row.did,
                trunkName: internal ? (names.trunks.get(row.trunkId ?? '') ?? null) : null,
                duration: row.duration,
                answered: row.answeredAt !== null,
                sipCode: row.sipCode,
                q850Cause: row.q850Cause,
                estimatedCost: publicRow.estimatedCost ?? null,
            }
        })
        sent += part.length
        if (sent >= limit) return
    }
}

export const exportCdrs = async (actor: Actor, query: ExportCdrsQuery, locale: Locale): Promise<CdrExport> => {
    const { format, ...filters } = query
    const internal = isSuperAdmin(actor)
    const where = buildCdrWhere(actor, filters, await loadScope(actor))
    const meta = {
        locale,
        timeZone: await reportTimeZone(actor, filters),
        from: filters.from,
        to: filters.to,
        generatedAt: new Date(),
        internal,
        omitted: 0,
    }

    // CSV e XLSX saem em fluxo, sem teto de linhas: o download começa já e a memória não cresce
    if (format === 'csv') {
        return {
            body: Readable.from(csvChunks(where, internal)),
            contentType: 'text/csv; charset=utf-8',
            filename: 'cdrs.csv',
        }
    }
    if (format === 'xlsx') {
        return {
            body: streamXlsx(reportBatches(where, internal), meta),
            contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            filename: 'cdrs.xlsx',
        }
    }

    // PDF é montado inteiro na memória: lê uma linha a mais que o limite só para saber se ficou alguém de fora
    const report: ReportCdr[] = []
    for await (const batch of reportBatches(where, internal, PDF_MAX_ROWS + 1)) report.push(...batch)
    const omitted = report.length > PDF_MAX_ROWS ? 1 : 0
    return {
        body: await buildPdf(report.slice(0, PDF_MAX_ROWS), { ...meta, omitted }),
        contentType: 'application/pdf',
        filename: 'cdrs.pdf',
    }
}

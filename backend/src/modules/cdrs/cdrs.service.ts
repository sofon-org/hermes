// Consulta do CDR. Membros de tenant veem só o próprio (o filtro de tenant é forçado); super_admin filtra por qualquer um.
import { and, count, desc, eq, gte, isNotNull, isNull, like, lt, or, type SQL } from 'drizzle-orm'
import { db } from '../../db/client'
import { cdrs } from '../../db/external/cdrs'
import { type Actor, assertTenantAccess, isSuperAdmin } from '../../lib/domain/roles'
import { pageWindow, paginate } from '../../lib/pagination'
import { escapeLike } from '../../lib/sql'
import { toCsv } from './cdrs.csv'
import { type CdrFilters, EXPORT_MAX_ROWS, type ListCdrsQuery } from './schemas/cdr.schema'

type CdrRow = typeof cdrs.$inferSelect

const toPublic = (row: CdrRow) => ({
    ...row,
    startedAt: row.startedAt.toISOString(),
    answeredAt: row.answeredAt?.toISOString() ?? null,
    endedAt: row.endedAt.toISOString(),
})

export const buildCdrWhere = (actor: Actor, filters: CdrFilters) => {
    const conditions: SQL[] = [gte(cdrs.startedAt, filters.from), lt(cdrs.startedAt, filters.to)]
    // outro tenant é 404, como no resto da API
    if (filters.tenantId) assertTenantAccess(actor, filters.tenantId)
    const tenantId = isSuperAdmin(actor) ? filters.tenantId : (actor.tenantId ?? '')
    if (tenantId) conditions.push(eq(cdrs.tenantId, tenantId))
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

export const listCdrs = async (actor: Actor, query: ListCdrsQuery) => {
    const where = buildCdrWhere(actor, query)
    const window = pageWindow(query)
    const page = await paginate(
        db
            .select()
            .from(cdrs)
            .where(where)
            .orderBy(desc(cdrs.startedAt), desc(cdrs.id))
            .limit(window.take)
            .offset(window.skip),
        db.select({ total: count() }).from(cdrs).where(where),
        window,
    )
    return { ...page, records: page.records.map(toPublic) }
}

export const exportCdrs = async (actor: Actor, filters: CdrFilters) => {
    const rows = await db
        .select()
        .from(cdrs)
        .where(buildCdrWhere(actor, filters))
        .orderBy(desc(cdrs.startedAt), desc(cdrs.id))
        .limit(EXPORT_MAX_ROWS)
    return toCsv(rows.map(toPublic))
}

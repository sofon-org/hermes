// Regras de tenants: domínio SIP e contrato IXC únicos. Bloquear barra chamadas novas (htable do Kamailio) e o painel.
// Apagar tenant com DIDs é 409: devolver os números antes. Contas SIP e usuários vão junto (cascade).
import { and, asc, count, eq, ilike, or, type SQL } from 'drizzle-orm'
import { db } from '../../db/client'
import { routePlans, sipAccounts, tenants } from '../../db/schema'
import { noteFor } from '../../lib/domain/internal-note'
import { type Actor, assertTenantAccess } from '../../lib/domain/roles'
import { AppError, isReferencedRowError, rethrowUniqueConflict } from '../../lib/errors'
import { pageWindow, paginate } from '../../lib/pagination'
import { requireReturned } from '../../lib/rows'
import { escapeLike } from '../../lib/sql'
import { requestReload } from '../kamailio/kamailio.publisher'
import type { CreateTenantInput, ListTenantsQuery, UpdateTenantInput } from './schemas/tenant.schema'

type TenantRow = typeof tenants.$inferSelect

const NOT_FOUND = 'tenant.not_found'
const CONFLICT = 'tenant.conflict'

// listar, criar, editar e apagar tenant é só da equipe: a observação interna sai inteira
const STAFF = { role: 'super_admin' } as const

const toPublicTenant = (row: TenantRow, actor: Pick<Actor, 'role'>) => ({
    id: row.id,
    name: row.name,
    sipDomain: row.sipDomain,
    ixcContractId: row.ixcContractId,
    status: row.status,
    blockedBy: row.blockedBy,
    maxInbound: row.maxInbound,
    maxOutbound: row.maxOutbound,
    maxCps: row.maxCps,
    maxCallsPerMinute: row.maxCallsPerMinute,
    maxDailyMinutes: row.maxDailyMinutes,
    routePlanId: row.routePlanId,
    allowInternational: row.allowInternational,
    blockedPrefixes: row.blockedPrefixes,
    timezone: row.timezone,
    internalNote: noteFor(actor, row.internalNote),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
})

export const requireTenant = async (id: string) => {
    const [row] = await db.select().from(tenants).where(eq(tenants.id, id)).limit(1)
    if (!row) throw new AppError(NOT_FOUND, 404)
    return row
}

const assertRoutePlan = async (id: string | undefined) => {
    if (!id) return
    const [row] = await db.select({ id: routePlans.id }).from(routePlans).where(eq(routePlans.id, id))
    if (!row) throw new AppError('route_plan.not_found', 404)
}

export const listTenants = async (query: ListTenantsQuery) => {
    const filters: SQL[] = []
    if (query.status) filters.push(eq(tenants.status, query.status))
    if (query.search) {
        const like = `%${escapeLike(query.search)}%`
        filters.push(or(ilike(tenants.name, like), ilike(tenants.sipDomain, like)) as SQL)
    }
    const where = filters.length ? and(...filters) : undefined
    const window = pageWindow(query)
    const page = await paginate(
        db
            .select()
            .from(tenants)
            .where(where)
            .orderBy(asc(tenants.name), asc(tenants.id))
            .limit(window.take)
            .offset(window.skip),
        db.select({ total: count() }).from(tenants).where(where),
        window,
    )
    return { ...page, records: page.records.map((row) => toPublicTenant(row, STAFF)) }
}

export const getTenant = async (actor: Actor, id: string) => {
    assertTenantAccess(actor, id)
    return toPublicTenant(await requireTenant(id), actor)
}

export const createTenant = async (input: CreateTenantInput) => {
    await assertRoutePlan(input.routePlanId)
    try {
        const tenant = toPublicTenant(requireReturned(await db.insert(tenants).values(input).returning()), STAFF)
        await requestReload('domain', 'htable')
        return tenant
    } catch (error) {
        rethrowUniqueConflict(error, CONFLICT)
    }
}

export const updateTenant = async (id: string, input: UpdateTenantInput) => {
    const current = await requireTenant(id)
    await assertRoutePlan(input.routePlanId)
    // o HA1 das contas depende do domínio: trocar o domínio com contas criadas quebraria todas as senhas SIP
    if (input.sipDomain && input.sipDomain !== current.sipDomain) {
        const [account] = await db
            .select({ id: sipAccounts.id })
            .from(sipAccounts)
            .where(eq(sipAccounts.tenantId, id))
            .limit(1)
        if (account) throw new AppError('tenant.sip_domain_locked', 409)
    }
    // status pelo painel é decisão manual: bloquear marca manual (o IXC não desfaz), ativar limpa a marca
    const blockedBy =
        input.status === undefined ? {} : { blockedBy: input.status === 'blocked' ? ('manual' as const) : null }
    try {
        const tenant = toPublicTenant(
            requireReturned(
                await db
                    .update(tenants)
                    .set({ ...input, ...blockedBy })
                    .where(eq(tenants.id, id))
                    .returning(),
            ),
            STAFF,
        )
        await requestReload('domain', 'htable')
        return tenant
    } catch (error) {
        rethrowUniqueConflict(error, CONFLICT)
    }
}

export const deleteTenant = async (id: string) => {
    await requireTenant(id)
    try {
        await db.delete(tenants).where(eq(tenants.id, id))
    } catch (error) {
        if (isReferencedRowError(error)) throw new AppError('tenant.has_dids', 409)
        throw error
    }
    await requestReload('domain', 'htable', 'permissions')
}

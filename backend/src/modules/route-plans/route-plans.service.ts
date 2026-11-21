// Regras de planos de rota e rotas de saída. Tudo vira regras do drouting no Kamailio: prefixo mais longo vence e,
// no empate, a maior prioridade. Plano em uso por tenant ou conta não apaga (409).
import { and, asc, count, desc, eq, ilike } from 'drizzle-orm'
import { db } from '../../db/client'
import { outboundRoutes, routePlans, trunkGroups } from '../../db/schema'
import { AppError, isReferencedRowError, rethrowUniqueConflict } from '../../lib/errors'
import { pageWindow, paginate } from '../../lib/pagination'
import { requireReturned } from '../../lib/rows'
import { escapeLike } from '../../lib/sql'
import { requestReload } from '../kamailio/kamailio.publisher'
import type {
    CreateOutboundRouteInput,
    CreateRoutePlanInput,
    ListRoutePlansQuery,
    UpdateOutboundRouteInput,
} from './schemas/route-plan.schema'

type PlanRow = typeof routePlans.$inferSelect
type RouteRow = typeof outboundRoutes.$inferSelect

const PLAN_NOT_FOUND = 'Plano de rotas não encontrado'
const ROUTE_NOT_FOUND = 'Rota não encontrada'

const toPublicPlan = (row: PlanRow) => ({
    id: row.id,
    name: row.name,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
})

const toPublicRoute = (row: RouteRow) => ({
    id: row.id,
    routePlanId: row.routePlanId,
    name: row.name,
    prefix: row.prefix,
    trunkGroupId: row.trunkGroupId,
    priority: row.priority,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
})

const requirePlan = async (id: string) => {
    const [row] = await db.select().from(routePlans).where(eq(routePlans.id, id)).limit(1)
    if (!row) throw new AppError(PLAN_NOT_FOUND, 404)
    return row
}

const assertTrunkGroup = async (id: string | undefined) => {
    if (!id) return
    const [row] = await db.select({ id: trunkGroups.id }).from(trunkGroups).where(eq(trunkGroups.id, id))
    if (!row) throw new AppError('Grupo de tronco não encontrado', 404)
}

export const listRoutePlans = async (query: ListRoutePlansQuery) => {
    const where = query.search ? ilike(routePlans.name, `%${escapeLike(query.search)}%`) : undefined
    const window = pageWindow(query)
    const page = await paginate(
        db.select().from(routePlans).where(where).orderBy(asc(routePlans.name)).limit(window.take).offset(window.skip),
        db.select({ total: count() }).from(routePlans).where(where),
        window,
    )
    return { ...page, records: page.records.map(toPublicPlan) }
}

export const getRoutePlan = async (id: string) => toPublicPlan(await requirePlan(id))

export const createRoutePlan = async (input: CreateRoutePlanInput) => {
    try {
        return toPublicPlan(requireReturned(await db.insert(routePlans).values(input).returning()))
    } catch (error) {
        rethrowUniqueConflict(error, 'Já existe um plano de rotas com esse nome')
    }
}

export const updateRoutePlan = async (id: string, input: CreateRoutePlanInput) => {
    await requirePlan(id)
    try {
        return toPublicPlan(
            requireReturned(await db.update(routePlans).set(input).where(eq(routePlans.id, id)).returning()),
        )
    } catch (error) {
        rethrowUniqueConflict(error, 'Já existe um plano de rotas com esse nome')
    }
}

export const deleteRoutePlan = async (id: string) => {
    await requirePlan(id)
    try {
        await db.delete(routePlans).where(eq(routePlans.id, id))
    } catch (error) {
        if (isReferencedRowError(error)) throw new AppError('Plano em uso por tenant ou conta SIP', 409)
        throw error
    }
    await requestReload('drouting')
}

export const listRoutes = async (routePlanId: string) => {
    await requirePlan(routePlanId)
    const rows = await db
        .select()
        .from(outboundRoutes)
        .where(eq(outboundRoutes.routePlanId, routePlanId))
        .orderBy(asc(outboundRoutes.prefix), desc(outboundRoutes.priority))
    return rows.map(toPublicRoute)
}

const requireRoute = async (routePlanId: string, id: string) => {
    const [row] = await db
        .select()
        .from(outboundRoutes)
        .where(and(eq(outboundRoutes.id, id), eq(outboundRoutes.routePlanId, routePlanId)))
        .limit(1)
    if (!row) throw new AppError(ROUTE_NOT_FOUND, 404)
    return row
}

const ROUTE_CONFLICT = 'Já existe uma rota com esse prefixo e prioridade no plano'

export const createRoute = async (routePlanId: string, input: CreateOutboundRouteInput) => {
    await requirePlan(routePlanId)
    await assertTrunkGroup(input.trunkGroupId)
    try {
        const route = toPublicRoute(
            requireReturned(
                await db
                    .insert(outboundRoutes)
                    .values({ ...input, routePlanId })
                    .returning(),
            ),
        )
        await requestReload('drouting')
        return route
    } catch (error) {
        rethrowUniqueConflict(error, ROUTE_CONFLICT)
    }
}

export const updateRoute = async (routePlanId: string, id: string, input: UpdateOutboundRouteInput) => {
    await requireRoute(routePlanId, id)
    await assertTrunkGroup(input.trunkGroupId)
    try {
        const rows = await db.update(outboundRoutes).set(input).where(eq(outboundRoutes.id, id)).returning()
        await requestReload('drouting')
        return toPublicRoute(requireReturned(rows))
    } catch (error) {
        rethrowUniqueConflict(error, ROUTE_CONFLICT)
    }
}

export const deleteRoute = async (routePlanId: string, id: string) => {
    await requireRoute(routePlanId, id)
    await db.delete(outboundRoutes).where(eq(outboundRoutes.id, id))
    await requestReload('drouting')
}

// Controllers de planos de rota e rotas de saída.
import { withErrorHandling } from '../../lib/errors'
import * as RoutePlansService from './route-plans.service'
import {
    createOutboundRouteSchema,
    createRoutePlanSchema,
    listRoutePlansQuerySchema,
    outboundRouteParamsSchema,
    routePlanIdParamsSchema,
    routePlanScopeParamsSchema,
    updateOutboundRouteSchema,
    updateRoutePlanSchema,
} from './schemas/route-plan.schema'

export const listPlans = withErrorHandling(async (req, reply) => {
    const result = await RoutePlansService.listRoutePlans(listRoutePlansQuerySchema.parse(req.query))
    return reply.send({ success: true, message: 'Planos de rota listados', ...result })
})

export const getPlan = withErrorHandling(async (req, reply) => {
    const { id } = routePlanIdParamsSchema.parse(req.params)
    const routePlan = await RoutePlansService.getRoutePlan(id)
    return reply.send({ success: true, message: 'Plano de rotas encontrado', routePlan })
})

export const createPlan = withErrorHandling(async (req, reply) => {
    const routePlan = await RoutePlansService.createRoutePlan(createRoutePlanSchema.parse(req.body))
    return reply.code(201).send({ success: true, message: 'Plano de rotas criado', routePlan })
})

export const updatePlan = withErrorHandling(async (req, reply) => {
    const { id } = routePlanIdParamsSchema.parse(req.params)
    const routePlan = await RoutePlansService.updateRoutePlan(id, updateRoutePlanSchema.parse(req.body))
    return reply.send({ success: true, message: 'Plano de rotas atualizado', routePlan })
})

export const removePlan = withErrorHandling(async (req, reply) => {
    const { id } = routePlanIdParamsSchema.parse(req.params)
    await RoutePlansService.deleteRoutePlan(id)
    return reply.send({ success: true, message: 'Plano de rotas apagado' })
})

export const listRoutes = withErrorHandling(async (req, reply) => {
    const { routePlanId } = routePlanScopeParamsSchema.parse(req.params)
    const routes = await RoutePlansService.listRoutes(routePlanId)
    return reply.send({ success: true, message: 'Rotas listadas', routes })
})

export const createRoute = withErrorHandling(async (req, reply) => {
    const { routePlanId } = routePlanScopeParamsSchema.parse(req.params)
    const route = await RoutePlansService.createRoute(routePlanId, createOutboundRouteSchema.parse(req.body))
    return reply.code(201).send({ success: true, message: 'Rota criada', route })
})

export const updateRoute = withErrorHandling(async (req, reply) => {
    const { routePlanId, id } = outboundRouteParamsSchema.parse(req.params)
    const route = await RoutePlansService.updateRoute(routePlanId, id, updateOutboundRouteSchema.parse(req.body))
    return reply.send({ success: true, message: 'Rota atualizada', route })
})

export const removeRoute = withErrorHandling(async (req, reply) => {
    const { routePlanId, id } = outboundRouteParamsSchema.parse(req.params)
    await RoutePlansService.deleteRoute(routePlanId, id)
    return reply.send({ success: true, message: 'Rota apagada' })
})

// Rotas HTTP de planos de rota (/route-plans) e das rotas de saída de cada plano. Infra global: só super_admin.
import type { FastifyInstance } from 'fastify'
import { messageResponse, responses, cookieSecurity as security } from '../../schemas/responses'
import { superAdminOnly } from '../auth/auth.middleware'
import * as RoutePlansController from './route-plans.controller'
import {
    OutboundRouteListResponse,
    OutboundRouteResponse,
    RoutePlanListResponse,
    RoutePlanResponse,
} from './schemas/route-plan.response'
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

const tags = ['Route plans']

export async function routePlansRoutes(router: FastifyInstance) {
    for (const hook of superAdminOnly) router.addHook('onRequest', hook)

    router.get(
        '/',
        {
            schema: {
                tags,
                summary: 'Lista planos de rota',
                security,
                querystring: listRoutePlansQuerySchema,
                response: responses({ 200: RoutePlanListResponse }, [400, 401, 403]),
            },
        },
        RoutePlansController.listPlans,
    )
    router.get(
        '/:id',
        {
            schema: {
                tags,
                summary: 'Busca um plano de rotas',
                security,
                params: routePlanIdParamsSchema,
                response: responses({ 200: RoutePlanResponse }, [400, 401, 403, 404]),
            },
        },
        RoutePlansController.getPlan,
    )
    router.post(
        '/',
        {
            schema: {
                tags,
                summary: 'Cria plano de rotas',
                security,
                body: createRoutePlanSchema,
                response: responses({ 201: RoutePlanResponse }, [400, 401, 403, 409]),
            },
        },
        RoutePlansController.createPlan,
    )
    router.patch(
        '/:id',
        {
            schema: {
                tags,
                summary: 'Renomeia plano de rotas',
                security,
                params: routePlanIdParamsSchema,
                body: updateRoutePlanSchema,
                response: responses({ 200: RoutePlanResponse }, [400, 401, 403, 404, 409]),
            },
        },
        RoutePlansController.updatePlan,
    )
    router.delete(
        '/:id',
        {
            schema: {
                tags,
                summary: 'Apaga plano de rotas e as rotas dele (409 se em uso)',
                security,
                params: routePlanIdParamsSchema,
                response: responses({ 200: messageResponse }, [400, 401, 403, 404, 409]),
            },
        },
        RoutePlansController.removePlan,
    )
}

const routeTags = ['Outbound routes']

export async function outboundRoutesRoutes(router: FastifyInstance) {
    for (const hook of superAdminOnly) router.addHook('onRequest', hook)

    router.get(
        '/',
        {
            schema: {
                tags: routeTags,
                summary: 'Lista as rotas do plano (por prefixo e prioridade)',
                security,
                params: routePlanScopeParamsSchema,
                response: responses({ 200: OutboundRouteListResponse }, [400, 401, 403, 404]),
            },
        },
        RoutePlansController.listRoutes,
    )
    router.post(
        '/',
        {
            schema: {
                tags: routeTags,
                summary: 'Cria rota (prefixo E.164 sem + para um grupo de tronco)',
                security,
                params: routePlanScopeParamsSchema,
                body: createOutboundRouteSchema,
                response: responses({ 201: OutboundRouteResponse }, [400, 401, 403, 404, 409]),
            },
        },
        RoutePlansController.createRoute,
    )
    router.patch(
        '/:id',
        {
            schema: {
                tags: routeTags,
                summary: 'Atualiza rota',
                security,
                params: outboundRouteParamsSchema,
                body: updateOutboundRouteSchema,
                response: responses({ 200: OutboundRouteResponse }, [400, 401, 403, 404, 409]),
            },
        },
        RoutePlansController.updateRoute,
    )
    router.delete(
        '/:id',
        {
            schema: {
                tags: routeTags,
                summary: 'Apaga rota',
                security,
                params: outboundRouteParamsSchema,
                response: responses({ 200: messageResponse }, [400, 401, 403, 404]),
            },
        },
        RoutePlansController.removeRoute,
    )
}

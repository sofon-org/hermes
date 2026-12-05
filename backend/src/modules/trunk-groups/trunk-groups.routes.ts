// Rotas de grupos de tronco (/trunk-groups). Infra global: só super_admin.
import type { FastifyInstance } from 'fastify'
import { messageResponse, responses, cookieSecurity as security } from '../../schemas/responses'
import { superAdminOnly } from '../auth/auth.middleware'
import { TrunkGroupListResponse, TrunkGroupResponse } from './schemas/trunk-group.response'
import {
    createTrunkGroupSchema,
    listTrunkGroupsQuerySchema,
    trunkGroupIdParamsSchema,
    updateTrunkGroupSchema,
} from './schemas/trunk-group.schema'
import * as TrunkGroupsController from './trunk-groups.controller'

const tags = ['Trunk groups']

export async function trunkGroupsRoutes(router: FastifyInstance) {
    for (const hook of superAdminOnly) router.addHook('onRequest', hook)

    router.get(
        '/',
        {
            schema: {
                tags,
                summary: 'Lista grupos de tronco com os troncos em ordem',
                security,
                querystring: listTrunkGroupsQuerySchema,
                response: responses({ 200: TrunkGroupListResponse }, [400, 401, 403]),
            },
        },
        TrunkGroupsController.list,
    )
    router.get(
        '/:id',
        {
            schema: {
                tags,
                summary: 'Busca um grupo de tronco',
                security,
                params: trunkGroupIdParamsSchema,
                response: responses({ 200: TrunkGroupResponse }, [400, 401, 403, 404]),
            },
        },
        TrunkGroupsController.get,
    )
    router.post(
        '/',
        {
            schema: {
                tags,
                summary: 'Cria grupo de tronco (trunkIds na ordem de failover; ordering manual por padrão)',
                security,
                body: createTrunkGroupSchema,
                response: responses({ 201: TrunkGroupResponse }, [400, 401, 403, 404, 409]),
            },
        },
        TrunkGroupsController.create,
    )
    router.patch(
        '/:id',
        {
            schema: {
                tags,
                summary: 'Atualiza nome, ordenação (manual ou lowest_cost) ou substitui a lista ordenada de troncos',
                security,
                params: trunkGroupIdParamsSchema,
                body: updateTrunkGroupSchema,
                response: responses({ 200: TrunkGroupResponse }, [400, 401, 403, 404, 409]),
            },
        },
        TrunkGroupsController.update,
    )
    router.delete(
        '/:id',
        {
            schema: {
                tags,
                summary: 'Apaga grupo de tronco (409 se alguma rota usa)',
                security,
                params: trunkGroupIdParamsSchema,
                response: responses({ 200: messageResponse }, [400, 401, 403, 404, 409]),
            },
        },
        TrunkGroupsController.remove,
    )
}

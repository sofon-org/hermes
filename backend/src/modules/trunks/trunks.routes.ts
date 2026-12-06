// Rotas de troncos (/trunks). Infra global: só super_admin.
import type { FastifyInstance } from 'fastify'
import { messageResponse, responses, cookieSecurity as security } from '../../schemas/responses'
import { superAdminOnly } from '../auth/auth.middleware'
import { TrunkListResponse, TrunkResponse } from './schemas/trunk.response'
import {
    createTrunkSchema,
    listTrunksQuerySchema,
    trunkIdParamsSchema,
    updateTrunkSchema,
} from './schemas/trunk.schema'
import * as TrunksController from './trunks.controller'

const tags = ['Trunks']

export async function trunksRoutes(router: FastifyInstance) {
    for (const hook of superAdminOnly) router.addHook('onRequest', hook)

    router.get(
        '/',
        {
            schema: {
                tags,
                summary: 'Lista troncos',
                security,
                querystring: listTrunksQuerySchema,
                response: responses({ 200: TrunkListResponse }, [400, 401, 403]),
            },
        },
        TrunksController.list,
    )
    router.get(
        '/:id',
        {
            schema: {
                tags,
                summary: 'Busca um tronco',
                security,
                params: trunkIdParamsSchema,
                response: responses({ 200: TrunkResponse }, [400, 401, 403, 404]),
            },
        },
        TrunksController.get,
    )
    router.post(
        '/',
        {
            schema: {
                tags,
                summary: 'Creates a trunk (by IP or REGISTER; the password becomes an HA1 and is not stored)',
                security,
                body: createTrunkSchema,
                response: responses({ 201: TrunkResponse }, [400, 401, 403, 409]),
            },
        },
        TrunksController.create,
    )
    router.patch(
        '/:id',
        {
            schema: {
                tags,
                summary: 'Updates a trunk (changing username or realm requires the password again)',
                security,
                params: trunkIdParamsSchema,
                body: updateTrunkSchema,
                response: responses({ 200: TrunkResponse }, [400, 401, 403, 404, 409]),
            },
        },
        TrunksController.update,
    )
    router.delete(
        '/:id',
        {
            schema: {
                tags,
                summary: 'Apaga tronco (409 se estiver em grupo)',
                security,
                params: trunkIdParamsSchema,
                response: responses({ 200: messageResponse }, [400, 401, 403, 404, 409]),
            },
        },
        TrunksController.remove,
    )
}

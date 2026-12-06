// Rotas dos DIDs (/dids). Membros do tenant leem os próprios; só super_admin cadastra, troca destino e remove.
import type { FastifyInstance } from 'fastify'
import { messageResponse, responses, cookieSecurity as security } from '../../schemas/responses'
import { authenticate, superAdminOnly } from '../auth/auth.middleware'
import * as DidsController from './dids.controller'
import { DidListResponse, DidResponse } from './schemas/did.response'
import { createDidSchema, didIdParamsSchema, listDidsQuerySchema, updateDidSchema } from './schemas/did.schema'

const tags = ['DIDs']

export async function didsRoutes(router: FastifyInstance) {
    router.get(
        '/',
        {
            onRequest: [authenticate],
            schema: {
                tags,
                summary: 'Lists DIDs (super_admin filters by tenant and by stock; others see only their tenant DIDs)',
                security,
                querystring: listDidsQuerySchema,
                response: responses({ 200: DidListResponse }, [400, 401]),
            },
        },
        DidsController.list,
    )
    router.get(
        '/:id',
        {
            onRequest: [authenticate],
            schema: {
                tags,
                summary: 'Busca um DID',
                security,
                params: didIdParamsSchema,
                response: responses({ 200: DidResponse }, [400, 401, 404]),
            },
        },
        DidsController.get,
    )
    router.post(
        '/',
        {
            onRequest: superAdminOnly,
            schema: {
                tags,
                summary: 'Cadastra DID: num tenant com o destino, ou em estoque (sem tenant e sem destino)',
                security,
                body: createDidSchema,
                response: responses({ 201: DidResponse }, [400, 401, 403, 404, 409]),
            },
        },
        DidsController.create,
    )
    router.patch(
        '/:id',
        {
            onRequest: superAdminOnly,
            schema: {
                tags,
                summary:
                    'Troca o destino, atribui um DID em estoque a um tenant (tenantId + destino) ou o devolve ao estoque (tenantId nulo)',
                security,
                params: didIdParamsSchema,
                body: updateDidSchema,
                response: responses({ 200: DidResponse }, [400, 401, 403, 404, 409]),
            },
        },
        DidsController.update,
    )
    router.delete(
        '/:id',
        {
            onRequest: superAdminOnly,
            schema: {
                tags,
                summary: 'Remove DID',
                security,
                params: didIdParamsSchema,
                response: responses({ 200: messageResponse }, [400, 401, 403, 404, 409]),
            },
        },
        DidsController.remove,
    )
}

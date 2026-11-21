// Rotas dos destinos bloqueados (/blocked-destinations). Infra global: só super_admin.
import type { FastifyInstance } from 'fastify'
import { messageResponse, responses, cookieSecurity as security } from '../../schemas/responses'
import { superAdminOnly } from '../auth/auth.middleware'
import * as BlockedDestinationsController from './blocked-destinations.controller'
import { BlockedDestinationListResponse, BlockedDestinationResponse } from './schemas/blocked-destination.response'
import { blockedDestinationIdParamsSchema, createBlockedDestinationSchema } from './schemas/blocked-destination.schema'

const tags = ['Blocked destinations']

export async function blockedDestinationsRoutes(router: FastifyInstance) {
    for (const hook of superAdminOnly) router.addHook('onRequest', hook)

    router.get(
        '/',
        {
            schema: {
                tags,
                summary: 'Lista os prefixos bloqueados',
                security,
                response: responses({ 200: BlockedDestinationListResponse }, [401, 403]),
            },
        },
        BlockedDestinationsController.list,
    )
    router.post(
        '/',
        {
            schema: {
                tags,
                summary: 'Bloqueia um prefixo para todas as contas SIP',
                security,
                body: createBlockedDestinationSchema,
                response: responses({ 201: BlockedDestinationResponse }, [400, 401, 403, 409]),
            },
        },
        BlockedDestinationsController.create,
    )
    router.delete(
        '/:id',
        {
            schema: {
                tags,
                summary: 'Desbloqueia um prefixo',
                security,
                params: blockedDestinationIdParamsSchema,
                response: responses({ 200: messageResponse }, [400, 401, 403, 404]),
            },
        },
        BlockedDestinationsController.remove,
    )
}

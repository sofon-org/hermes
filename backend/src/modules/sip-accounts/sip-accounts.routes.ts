// Rotas das contas SIP (/tenants/:tenantId/sip-accounts). Membros do tenant leem; super_admin e admin do tenant escrevem.
import type { FastifyInstance } from 'fastify'
import { messageResponse, responses, cookieSecurity as security, tenantScopeParams } from '../../schemas/responses'
import { authenticate, tenantAdminOnly } from '../auth/auth.middleware'
import {
    SipAccountListResponse,
    SipAccountResponse,
    SipAccountWithPasswordResponse,
} from './schemas/sip-account.response'
import {
    createSipAccountSchema,
    listSipAccountsQuerySchema,
    sipAccountParamsSchema,
    updateSipAccountSchema,
} from './schemas/sip-account.schema'
import * as SipAccountsController from './sip-accounts.controller'

const tags = ['SIP accounts']

export async function sipAccountsRoutes(router: FastifyInstance) {
    router.get(
        '/',
        {
            onRequest: [authenticate],
            schema: {
                tags,
                summary: 'Lista as contas SIP do tenant',
                security,
                params: tenantScopeParams,
                querystring: listSipAccountsQuerySchema,
                response: responses({ 200: SipAccountListResponse }, [400, 401, 404]),
            },
        },
        SipAccountsController.list,
    )
    router.get(
        '/:id',
        {
            onRequest: [authenticate],
            schema: {
                tags,
                summary: 'Busca uma conta SIP',
                security,
                params: sipAccountParamsSchema,
                response: responses({ 200: SipAccountResponse }, [400, 401, 404]),
            },
        },
        SipAccountsController.get,
    )
    router.post(
        '/',
        {
            onRequest: tenantAdminOnly,
            schema: {
                tags,
                summary: 'Creates a SIP account (digest: password generated and returned once; IP: address list)',
                security,
                params: tenantScopeParams,
                body: createSipAccountSchema,
                response: responses({ 201: SipAccountWithPasswordResponse }, [400, 401, 403, 404, 409]),
            },
        },
        SipAccountsController.create,
    )
    router.patch(
        '/:id',
        {
            onRequest: tenantAdminOnly,
            schema: {
                tags,
                summary: 'Atualiza conta SIP (addresses substitui a lista inteira)',
                security,
                params: sipAccountParamsSchema,
                body: updateSipAccountSchema,
                response: responses({ 200: SipAccountResponse }, [400, 401, 403, 404, 409]),
            },
        },
        SipAccountsController.update,
    )
    router.post(
        '/:id/reset-password',
        {
            onRequest: tenantAdminOnly,
            schema: {
                tags,
                summary: 'Gera senha SIP nova (devolvida uma vez)',
                security,
                params: sipAccountParamsSchema,
                response: responses({ 200: SipAccountWithPasswordResponse }, [400, 401, 403, 404]),
            },
        },
        SipAccountsController.resetPassword,
    )
    router.delete(
        '/:id',
        {
            onRequest: tenantAdminOnly,
            schema: {
                tags,
                summary: 'Apaga conta SIP (409 se for destino de DID)',
                security,
                params: sipAccountParamsSchema,
                response: responses({ 200: messageResponse }, [400, 401, 403, 404, 409]),
            },
        },
        SipAccountsController.remove,
    )
}

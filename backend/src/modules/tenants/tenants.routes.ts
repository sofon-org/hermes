// Rotas de tenants (/tenants). Só super_admin lista e escreve; membros do tenant leem o próprio.
import type { FastifyInstance } from 'fastify'
import { messageResponse, responses, cookieSecurity as security } from '../../schemas/responses'
import { authenticate, superAdminOnly } from '../auth/auth.middleware'
import { TenantListResponse, TenantResponse } from './schemas/tenant.response'
import {
    createTenantSchema,
    listTenantsQuerySchema,
    tenantIdParamsSchema,
    updateTenantSchema,
} from './schemas/tenant.schema'
import * as TenantsController from './tenants.controller'

const tags = ['Tenants']

export async function tenantsRoutes(router: FastifyInstance) {
    router.get(
        '/',
        {
            onRequest: superAdminOnly,
            schema: {
                tags,
                summary: 'Lists tenants with search, status filter and pagination',
                security,
                querystring: listTenantsQuerySchema,
                response: responses({ 200: TenantListResponse }, [400, 401, 403]),
            },
        },
        TenantsController.list,
    )
    router.get(
        '/:id',
        {
            onRequest: [authenticate],
            schema: {
                tags,
                summary: 'Gets a tenant (tenant members read their own)',
                security,
                params: tenantIdParamsSchema,
                response: responses({ 200: TenantResponse }, [400, 401, 404]),
            },
        },
        TenantsController.get,
    )
    router.post(
        '/',
        {
            onRequest: superAdminOnly,
            schema: {
                tags,
                summary: 'Creates a tenant (own SIP domain, channel limits and route plan)',
                security,
                body: createTenantSchema,
                response: responses({ 201: TenantResponse }, [400, 401, 403, 404, 409]),
            },
        },
        TenantsController.create,
    )
    router.patch(
        '/:id',
        {
            onRequest: superAdminOnly,
            schema: {
                tags,
                summary: 'Atualiza tenant (status blocked barra chamadas novas)',
                security,
                params: tenantIdParamsSchema,
                body: updateTenantSchema,
                response: responses({ 200: TenantResponse }, [400, 401, 403, 404, 409]),
            },
        },
        TenantsController.update,
    )
    router.delete(
        '/:id',
        {
            onRequest: superAdminOnly,
            schema: {
                tags,
                summary: 'Deletes a tenant with its accounts and users (409 if it still has DIDs)',
                security,
                params: tenantIdParamsSchema,
                response: responses({ 200: messageResponse }, [400, 401, 403, 404, 409]),
            },
        },
        TenantsController.remove,
    )
}

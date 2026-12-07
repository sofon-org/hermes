// Rotas do consumo diário (/tenants/:tenantId/usage). Só a equipe interna (ADR-0026).
import type { FastifyInstance } from 'fastify'
import { responses, cookieSecurity as security } from '../../schemas/responses'
import { superAdminOnly } from '../auth/auth.middleware'
import { ReleaseUsageResponse, TenantUsageResponse } from './schemas/usage.response'
import { releaseUsageSchema, tenantUsageParamsSchema } from './schemas/usage.schema'
import * as UsageController from './usage.controller'

const tags = ['Usage']

export async function usageRoutes(router: FastifyInstance) {
    router.get(
        '/',
        {
            onRequest: superAdminOnly,
            schema: {
                tags,
                summary: 'Consumo de minutos de saída hoje (dia local do tenant) e teto de cada conta',
                security,
                params: tenantUsageParamsSchema,
                response: responses({ 200: TenantUsageResponse }, [400, 401, 403, 404, 502]),
            },
        },
        UsageController.get,
    )
    router.post(
        '/release',
        {
            onRequest: superAdminOnly,
            schema: {
                tags,
                summary: 'Libera o teto de hoje: zera o consumo do tenant ou de uma conta',
                security,
                params: tenantUsageParamsSchema,
                body: releaseUsageSchema,
                response: responses({ 200: ReleaseUsageResponse }, [400, 401, 403, 404, 502]),
            },
        },
        UsageController.release,
    )
}

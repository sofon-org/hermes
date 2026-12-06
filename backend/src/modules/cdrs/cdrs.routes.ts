// Rotas do CDR (/cdrs). Qualquer autenticado lê; membros de tenant só o próprio.
import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { responses, cookieSecurity as security } from '../../schemas/responses'
import { authenticate, superAdminOnly } from '../auth/auth.middleware'
import * as CdrsController from './cdrs.controller'
import { CdrListResponse, CdrTimeseriesResponse, CdrTopTenantsResponse } from './schemas/cdr.response'
import { cdrFiltersSchema, exportCdrsQuerySchema, listCdrsQuerySchema } from './schemas/cdr.schema'

const tags = ['CDRs']

export async function cdrsRoutes(router: FastifyInstance) {
    router.get(
        '/',
        {
            onRequest: [authenticate],
            schema: {
                tags,
                summary: 'Lists CDRs of a period (up to 31 days) with filters',
                security,
                querystring: listCdrsQuerySchema,
                response: responses({ 200: CdrListResponse }, [400, 401, 404]),
            },
        },
        CdrsController.list,
    )
    router.get(
        '/timeseries',
        {
            onRequest: [authenticate],
            schema: {
                tags,
                summary: 'Chamadas atendidas e com falha por hora ou dia, com os mesmos filtros da listagem',
                security,
                querystring: cdrFiltersSchema,
                response: responses({ 200: CdrTimeseriesResponse }, [400, 401, 404]),
            },
        },
        CdrsController.timeseries,
    )
    router.get(
        '/top-tenants',
        {
            onRequest: superAdminOnly,
            schema: {
                tags,
                summary: 'Top 5 tenants by call count in the period (answered and failed), same filters as the list',
                security,
                querystring: cdrFiltersSchema,
                response: responses({ 200: CdrTopTenantsResponse }, [400, 401, 403]),
            },
        },
        CdrsController.topTenants,
    )
    router.get(
        '/export',
        {
            onRequest: [authenticate],
            // exportação é pesada: limite próprio bem menor que o global
            config: { rateLimit: { max: 10, timeWindow: '1 minute' } },
            schema: {
                tags,
                summary:
                    'Exports CDRs of the period (format=csv|xlsx|pdf; CSV and XLSX stream with no row cap (XLSX up to the Excel limit), PDF up to 5 thousand). XLSX and PDF follow the Accept-Language header (en or pt-BR)',
                security,
                querystring: exportCdrsQuerySchema,
                response: responses({ 200: z.string() }, [400, 401, 404, 429]),
            },
        },
        CdrsController.exportReport,
    )
}

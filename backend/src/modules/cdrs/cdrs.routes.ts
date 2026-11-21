// Rotas do CDR (/cdrs). Qualquer autenticado lê; membros de tenant só o próprio.
import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { responses, cookieSecurity as security } from '../../schemas/responses'
import { authenticate } from '../auth/auth.middleware'
import * as CdrsController from './cdrs.controller'
import { CdrListResponse } from './schemas/cdr.response'
import { cdrFiltersSchema, listCdrsQuerySchema } from './schemas/cdr.schema'

const tags = ['CDRs']

export async function cdrsRoutes(router: FastifyInstance) {
    router.get(
        '/',
        {
            onRequest: [authenticate],
            schema: {
                tags,
                summary: 'Lista CDRs de um período (máximo 31 dias) com filtros',
                security,
                querystring: listCdrsQuerySchema,
                response: responses({ 200: CdrListResponse }, [400, 401, 404]),
            },
        },
        CdrsController.list,
    )
    router.get(
        '/export',
        {
            onRequest: [authenticate],
            // exportação é pesada: limite próprio bem menor que o global
            config: { rateLimit: { max: 10, timeWindow: '1 minute' } },
            schema: {
                tags,
                summary: 'Exporta CDRs do período em CSV (até 50 mil linhas, separador ;)',
                security,
                querystring: cdrFiltersSchema,
                response: responses({ 200: z.string() }, [400, 401, 404, 429]),
            },
        },
        CdrsController.exportCsv,
    )
}

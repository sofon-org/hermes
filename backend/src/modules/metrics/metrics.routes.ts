// Rotas das métricas (/metrics). super_admin vê tudo ou filtra por tenant; admin de tenant vê o próprio (usuário restrito não acessa: o total é do tenant todo).
import type { FastifyInstance } from 'fastify'
import { responses, cookieSecurity as security } from '../../schemas/responses'
import { tenantAdminOnly } from '../auth/auth.middleware'
import * as MetricsController from './metrics.controller'
import { ChannelsResponse, SummaryResponse } from './schemas/metrics.response'
import { channelsQuerySchema, summaryQuerySchema } from './schemas/metrics.schema'

const tags = ['Metrics']

export async function metricsRoutes(router: FastifyInstance) {
    router.get(
        '/channels',
        {
            onRequest: tenantAdminOnly,
            schema: {
                tags,
                summary: 'Active channels right now (tenant inbound and outbound, or system total)',
                security,
                querystring: channelsQuerySchema,
                response: responses({ 200: ChannelsResponse }, [400, 401, 404, 502]),
            },
        },
        MetricsController.channels,
    )
    router.get(
        '/summary',
        {
            onRequest: tenantAdminOnly,
            schema: {
                tags,
                summary: 'Period summary: attempts, ASR, ACD and minutes, by direction, carrier and SIP code',
                security,
                querystring: summaryQuerySchema,
                response: responses({ 200: SummaryResponse }, [400, 401, 404]),
            },
        },
        MetricsController.summary,
    )
}

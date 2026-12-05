// Rotas do monitoramento (/monitoring). Só a equipe interna; o endpoint Prometheus usa token.
import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { responses, cookieSecurity as security } from '../../schemas/responses'
import { superAdminOnly } from '../auth/auth.middleware'
import * as MonitoringController from './monitoring.controller'
import {
    ExtensionListResponse,
    InfraResponse,
    MonitorEventListResponse,
    OverviewResponse,
    TenantGroupListResponse,
} from './schemas/monitoring.response'
import {
    listEventsQuerySchema,
    listExtensionsQuerySchema,
    listTenantGroupsQuerySchema,
    unbanIpBodySchema,
} from './schemas/monitoring.schema'

const tags = ['Monitoring']

export async function monitoringRoutes(router: FastifyInstance) {
    router.get(
        '/overview',
        {
            onRequest: superAdminOnly,
            schema: {
                tags,
                summary: 'Troncos (no ar ou caídos) e total de ramais online e offline',
                security,
                response: responses({ 200: OverviewResponse }, [401, 403]),
            },
        },
        MonitoringController.overview,
    )
    router.get(
        '/extensions',
        {
            onRequest: superAdminOnly,
            schema: {
                tags,
                summary: 'Contas SIP com senha e se estão registradas (offline primeiro)',
                security,
                querystring: listExtensionsQuerySchema,
                response: responses({ 200: ExtensionListResponse }, [400, 401, 403]),
            },
        },
        MonitoringController.extensions,
    )
    router.get(
        '/tenants',
        {
            onRequest: superAdminOnly,
            schema: {
                tags,
                summary: 'Ramais online e offline por empresa (as com problema primeiro)',
                security,
                querystring: listTenantGroupsQuerySchema,
                response: responses({ 200: TenantGroupListResponse }, [400, 401, 403]),
            },
        },
        MonitoringController.tenantGroups,
    )
    router.get(
        '/events',
        {
            onRequest: superAdminOnly,
            schema: {
                tags,
                summary: 'Histórico de quedas e voltas de troncos e ramais',
                security,
                querystring: listEventsQuerySchema,
                response: responses({ 200: MonitorEventListResponse }, [400, 401, 403]),
            },
        },
        MonitoringController.events,
    )
    router.get(
        '/infra',
        {
            onRequest: superAdminOnly,
            schema: {
                tags,
                summary: 'Saúde da infraestrutura: serviços, fila de CDR, tráfego SIP, IPs banidos e memória',
                security,
                response: responses({ 200: InfraResponse }, [401, 403]),
            },
        },
        MonitoringController.infra,
    )
    router.post(
        '/infra/unban',
        {
            onRequest: superAdminOnly,
            schema: {
                tags,
                summary: 'Libera um IP banido por flood ou por falhas de autenticação',
                security,
                body: unbanIpBodySchema,
                response: responses(
                    { 200: z.object({ success: z.literal(true), message: z.string() }) },
                    [400, 401, 403, 502],
                ),
            },
        },
        MonitoringController.unbanIp,
    )
    router.get(
        '/prometheus',
        {
            schema: {
                tags,
                summary: 'Métricas no formato Prometheus (Authorization: Bearer METRICS_TOKEN)',
                hide: false,
            },
        },
        MonitoringController.prometheus,
    )
}

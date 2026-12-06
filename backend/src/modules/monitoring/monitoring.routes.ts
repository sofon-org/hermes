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
                summary: 'Trunks (up or down) and total of online and offline extensions',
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
                summary: 'SIP accounts with a password and whether they are registered (offline first)',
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
                summary: 'History of trunk and extension drops and recoveries',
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
                summary: 'Infrastructure health: services, CDR queue, SIP traffic, banned IPs and memory',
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
                summary: 'Unbans an IP banned for flooding or authentication failures',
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
                summary: 'Metrics in Prometheus format (Authorization: Bearer METRICS_TOKEN)',
                hide: false,
            },
        },
        MonitoringController.prometheus,
    )
}

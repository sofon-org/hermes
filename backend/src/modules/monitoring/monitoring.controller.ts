// Controllers do monitoramento.
import { env } from '../../lib/env'
import { withErrorHandling } from '../../lib/errors'
import * as MonitoringInfra from './monitoring.infra'
import * as MonitoringService from './monitoring.service'
import {
    listEventsQuerySchema,
    listExtensionsQuerySchema,
    listTenantGroupsQuerySchema,
    unbanIpBodySchema,
} from './schemas/monitoring.schema'

export const overview = withErrorHandling(async (_req, reply) =>
    reply.send({
        success: true,
        message: 'Trunks and extensions status',
        overview: await MonitoringService.getOverview(),
    }),
)

export const extensions = withErrorHandling(async (req, reply) => {
    const result = await MonitoringService.listExtensions(listExtensionsQuerySchema.parse(req.query))
    return reply.send({ success: true, message: 'Extensions listed', ...result })
})

export const tenantGroups = withErrorHandling(async (req, reply) => {
    const result = await MonitoringService.listTenantGroups(listTenantGroupsQuerySchema.parse(req.query))
    return reply.send({ success: true, message: 'Companies listed', ...result })
})

export const events = withErrorHandling(async (req, reply) => {
    const result = await MonitoringService.listEvents(listEventsQuerySchema.parse(req.query))
    return reply.send({ success: true, message: 'Events listed', ...result })
})

export const infra = withErrorHandling(async (_req, reply) =>
    reply.send({ success: true, message: 'Infrastructure health', infra: await MonitoringInfra.getInfraHealth() }),
)

export const unbanIp = withErrorHandling(async (req, reply) => {
    const { ip } = unbanIpBodySchema.parse(req.body)
    await MonitoringInfra.unbanIp(ip)
    return reply.send({ success: true, message: 'IP unbanned' })
})

// Prometheus: autenticação por token (o scraper não tem cookie). Sem METRICS_TOKEN o endpoint não existe (404).
export const prometheus = withErrorHandling(async (req, reply) => {
    if (!env.METRICS_TOKEN || req.headers.authorization !== `Bearer ${env.METRICS_TOKEN}`) {
        return reply.code(404).send({ success: false, code: 'http.not_found', message: 'Not found' })
    }
    return reply.type('text/plain; version=0.0.4').send(await MonitoringService.renderPrometheus())
})

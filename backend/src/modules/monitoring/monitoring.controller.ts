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
        message: 'Situação de troncos e ramais',
        overview: await MonitoringService.getOverview(),
    }),
)

export const extensions = withErrorHandling(async (req, reply) => {
    const result = await MonitoringService.listExtensions(listExtensionsQuerySchema.parse(req.query))
    return reply.send({ success: true, message: 'Ramais listados', ...result })
})

export const tenantGroups = withErrorHandling(async (req, reply) => {
    const result = await MonitoringService.listTenantGroups(listTenantGroupsQuerySchema.parse(req.query))
    return reply.send({ success: true, message: 'Empresas listadas', ...result })
})

export const events = withErrorHandling(async (req, reply) => {
    const result = await MonitoringService.listEvents(listEventsQuerySchema.parse(req.query))
    return reply.send({ success: true, message: 'Eventos listados', ...result })
})

export const infra = withErrorHandling(async (_req, reply) =>
    reply.send({ success: true, message: 'Saúde da infraestrutura', infra: await MonitoringInfra.getInfraHealth() }),
)

export const unbanIp = withErrorHandling(async (req, reply) => {
    const { ip } = unbanIpBodySchema.parse(req.body)
    await MonitoringInfra.unbanIp(ip)
    return reply.send({ success: true, message: 'IP liberado' })
})

// Prometheus: autenticação por token (o scraper não tem cookie). Sem METRICS_TOKEN o endpoint não existe (404).
export const prometheus = withErrorHandling(async (req, reply) => {
    if (!env.METRICS_TOKEN || req.headers.authorization !== `Bearer ${env.METRICS_TOKEN}`) {
        return reply.code(404).send({ success: false, message: 'Não encontrado' })
    }
    return reply.type('text/plain; version=0.0.4').send(await MonitoringService.renderPrometheus())
})

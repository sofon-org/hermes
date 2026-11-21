// Controllers das métricas.
import { withErrorHandling } from '../../lib/errors'
import { requireActor } from '../auth/auth.middleware'
import * as MetricsService from './metrics.service'
import { channelsQuerySchema, summaryQuerySchema } from './schemas/metrics.schema'

export const channels = withErrorHandling(async (req, reply) => {
    const result = await MetricsService.getChannels(requireActor(req), channelsQuerySchema.parse(req.query))
    return reply.send({ success: true, message: 'Canais ativos', channels: result })
})

export const summary = withErrorHandling(async (req, reply) => {
    const result = await MetricsService.getSummary(requireActor(req), summaryQuerySchema.parse(req.query))
    return reply.send({ success: true, message: 'Resumo do período', summary: result })
})

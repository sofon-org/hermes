// Controllers do consumo diário.
import { withErrorHandling } from '../../lib/errors'
import { releaseUsageSchema, tenantUsageParamsSchema } from './schemas/usage.schema'
import * as UsageService from './usage.service'

export const get = withErrorHandling(async (req, reply) => {
    const { tenantId } = tenantUsageParamsSchema.parse(req.params)
    return reply.send({ success: true, message: 'Usage found', ...(await UsageService.getTenantUsage(tenantId)) })
})

export const release = withErrorHandling(async (req, reply) => {
    const { tenantId } = tenantUsageParamsSchema.parse(req.params)
    const { sipAccountId } = releaseUsageSchema.parse(req.body ?? {})
    await UsageService.releaseUsage(tenantId, sipAccountId)
    return reply.send({ success: true, message: 'Usage released' })
})

// Controllers do CDR.
import { withErrorHandling } from '../../lib/errors'
import { resolveLocale } from '../../lib/locale'
import { requireActor } from '../auth/auth.middleware'
import * as CdrsService from './cdrs.service'
import { cdrFiltersSchema, exportCdrsQuerySchema, listCdrsQuerySchema } from './schemas/cdr.schema'

export const list = withErrorHandling(async (req, reply) => {
    const result = await CdrsService.listCdrs(requireActor(req), listCdrsQuerySchema.parse(req.query))
    return reply.send({ success: true, message: 'CDRs listed', ...result })
})

export const timeseries = withErrorHandling(async (req, reply) => {
    const result = await CdrsService.cdrTimeseries(requireActor(req), cdrFiltersSchema.parse(req.query))
    return reply.send({ success: true, message: 'Period series', ...result })
})

export const topTenants = withErrorHandling(async (req, reply) => {
    const result = await CdrsService.topTenants(requireActor(req), cdrFiltersSchema.parse(req.query))
    return reply.send({ success: true, message: 'Top tenants', ...result })
})

export const exportReport = withErrorHandling(async (req, reply) => {
    const file = await CdrsService.exportCdrs(
        requireActor(req),
        exportCdrsQuerySchema.parse(req.query),
        resolveLocale(req.headers['accept-language']),
    )
    return reply
        .header('content-type', file.contentType)
        .header('content-disposition', `attachment; filename="${file.filename}"`)
        .send(file.body)
})

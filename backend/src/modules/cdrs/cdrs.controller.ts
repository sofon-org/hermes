// Controllers do CDR.
import { withErrorHandling } from '../../lib/errors'
import { requireActor } from '../auth/auth.middleware'
import * as CdrsService from './cdrs.service'
import { exportCdrsQuerySchema, listCdrsQuerySchema } from './schemas/cdr.schema'

export const list = withErrorHandling(async (req, reply) => {
    const result = await CdrsService.listCdrs(requireActor(req), listCdrsQuerySchema.parse(req.query))
    return reply.send({ success: true, message: 'CDRs listados', ...result })
})

export const exportReport = withErrorHandling(async (req, reply) => {
    const file = await CdrsService.exportCdrs(requireActor(req), exportCdrsQuerySchema.parse(req.query))
    return reply
        .header('content-type', file.contentType)
        .header('content-disposition', `attachment; filename="${file.filename}"`)
        .send(file.body)
})

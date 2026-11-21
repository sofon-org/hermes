// Controllers do CDR.
import { withErrorHandling } from '../../lib/errors'
import { requireActor } from '../auth/auth.middleware'
import * as CdrsService from './cdrs.service'
import { cdrFiltersSchema, listCdrsQuerySchema } from './schemas/cdr.schema'

export const list = withErrorHandling(async (req, reply) => {
    const result = await CdrsService.listCdrs(requireActor(req), listCdrsQuerySchema.parse(req.query))
    return reply.send({ success: true, message: 'CDRs listados', ...result })
})

export const exportCsv = withErrorHandling(async (req, reply) => {
    const csv = await CdrsService.exportCdrs(requireActor(req), cdrFiltersSchema.parse(req.query))
    return reply
        .header('content-type', 'text/csv; charset=utf-8')
        .header('content-disposition', 'attachment; filename="cdrs.csv"')
        .send(`﻿${csv}`)
})

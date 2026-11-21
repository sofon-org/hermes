// Respostas do CDR.
import { z } from 'zod'
import { cdrDirections } from '../../../db/external/cdrs'
import { paginatedResponse } from '../../../schemas/responses'

export const CdrSchema = z.object({
    id: z.number(),
    callId: z.string(),
    direction: z.enum(cdrDirections),
    tenantId: z.string().nullable(),
    sipAccountId: z.string().nullable(),
    trunkId: z.string().nullable(),
    did: z.string().nullable(),
    src: z.string().nullable(),
    dst: z.string().nullable(),
    startedAt: z.string(),
    answeredAt: z.string().nullable(),
    endedAt: z.string(),
    duration: z.number(),
    sipCode: z.number(),
    q850Cause: z.number().nullable(),
})

export const CdrListResponse = paginatedResponse(CdrSchema)

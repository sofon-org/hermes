// Respostas dos alertas de fraude.
import { z } from 'zod'
import { paginatedResponse } from '../../../schemas/responses'

export const FraudAlertSchema = z.object({
    id: z.string(),
    tenantId: z.string(),
    sipAccountId: z.string(),
    callsPerMinute: z.number(),
    windowStart: z.string(),
    createdAt: z.string(),
})

export const FraudAlertListResponse = paginatedResponse(FraudAlertSchema)

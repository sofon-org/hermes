// Respostas dos alertas de fraude.
import { z } from 'zod'
import { fraudAlertKinds } from '../../../db/schema'
import { paginatedResponse } from '../../../schemas/responses'

export const FraudAlertSchema = z.object({
    id: z.string(),
    tenantId: z.string(),
    sipAccountId: z.string(),
    // volume: acima do valor do servidor; rate_limit e destination: recusas na janela; minutes_cap: teto do dia
    kind: z.enum(fraudAlertKinds),
    callsPerMinute: z.number(),
    windowStart: z.string(),
    createdAt: z.string(),
})

export const FraudAlertListResponse = paginatedResponse(FraudAlertSchema)

// Respostas do consumo diário.
import { z } from 'zod'
import { messageResponse } from '../../../schemas/responses'

const Usage = z.object({
    usedSeconds: z.number(),
    // teto em minutos (nulo = sem teto)
    capMinutes: z.number().nullable(),
})

export const TenantUsageResponse = z.object({
    success: z.literal(true),
    message: z.string(),
    // dia local do tenant (AAAA-MM-DD)
    day: z.string(),
    tenant: Usage,
    accounts: z.array(Usage.extend({ sipAccountId: z.string(), username: z.string() })),
})

export const ReleaseUsageResponse = messageResponse

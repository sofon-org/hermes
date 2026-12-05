// Respostas do módulo de tarifas.
import { z } from 'zod'
import { paginatedResponse } from '../../../schemas/responses'

export const TrunkRateSchema = z.object({
    id: z.string(),
    trunkId: z.string(),
    prefix: z.string(),
    costPerMinute: z.number(),
    connectionFee: z.number(),
    minSeconds: z.number(),
    incrementSeconds: z.number(),
    createdAt: z.string(),
    updatedAt: z.string(),
})

export const TrunkRateResponse = z.object({ success: z.literal(true), message: z.string(), rate: TrunkRateSchema })
export const TrunkRateListResponse = paginatedResponse(TrunkRateSchema)

export const ImportTrunkRatesResponse = z.object({
    success: z.literal(true),
    message: z.string(),
    created: z.number(),
    updated: z.number(),
    // só no modo replace: tarifas que estavam no banco e não vieram no arquivo
    removed: z.number(),
    // linha = posição no arquivo enviado, começando em 1
    rejected: z.array(z.object({ row: z.number(), prefix: z.string().nullable(), reason: z.string() })),
})

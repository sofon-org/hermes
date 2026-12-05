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
    // IP de quem recusou a chamada (operadora na saída, telefone na entrada); nulo quando atendida ou sem resposta de rede
    rejectIp: z.string().nullable(),
    // custo estimado pela tarifa atual do tronco (só saída); nulo sem tronco ou sem tarifa que cubra o destino
    estimatedCost: z.number().nullable(),
    // tarifa usada na estimativa (a de hoje, prefixo mais longo do tronco); nula quando não há custo estimado
    appliedRate: z
        .object({
            prefix: z.string(),
            costPerMinute: z.number(),
            connectionFee: z.number(),
            minSeconds: z.number(),
            incrementSeconds: z.number(),
        })
        .nullable(),
})

// total para de contar em 10.000 (totalCapped = há mais registros do que isso)
export const CdrListResponse = paginatedResponse(CdrSchema).extend({ totalCapped: z.boolean() })

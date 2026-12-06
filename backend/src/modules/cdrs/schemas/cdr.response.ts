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

// empresas que mais chamaram no período, da maior para a menor
export const CdrTopTenantsResponse = z.object({
    success: z.literal(true),
    message: z.string(),
    tenants: z.array(
        z.object({
            tenantId: z.string(),
            name: z.string(),
            total: z.number(),
            answered: z.number(),
            failed: z.number(),
        }),
    ),
})

// série para o gráfico: balde de uma hora (período até 48 h) ou de um dia no fuso do provedor; baldes sem chamada não vêm
export const CdrTimeseriesResponse = z.object({
    success: z.literal(true),
    message: z.string(),
    bucket: z.enum(['hour', 'day']),
    points: z.array(z.object({ at: z.string(), answered: z.number(), failed: z.number() })),
})

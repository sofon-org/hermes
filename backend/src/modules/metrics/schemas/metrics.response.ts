// Respostas das métricas.
import { z } from 'zod'

export const ChannelsResponse = z.object({
    success: z.literal(true),
    message: z.string(),
    // com tenant: canais de entrada e saída dele agora (só chamadas com operadora); sem tenant: diálogos no sistema todo
    channels: z.object({
        tenantId: z.string().nullable(),
        inbound: z.number().nullable(),
        outbound: z.number().nullable(),
        total: z.number(),
    }),
})

const Totals = z.object({
    attempts: z.number(),
    answered: z.number(),
    // taxa de atendimento (answer-seizure ratio), 0 a 1
    asr: z.number(),
    // duração média das atendidas, em segundos (average call duration)
    acdSeconds: z.number(),
    minutes: z.number(),
})

export const SummaryResponse = z.object({
    success: z.literal(true),
    message: z.string(),
    summary: z.object({
        totals: Totals,
        byDirection: z.array(Totals.extend({ direction: z.string() })),
        byTrunk: z.array(Totals.extend({ trunkId: z.string(), trunkName: z.string().nullable() })),
        bySipCode: z.array(z.object({ sipCode: z.number(), q850Cause: z.number().nullable(), calls: z.number() })),
    }),
})

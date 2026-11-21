// Zod schema de resposta de health. Sem schemas/health.schema.ts porque a rota não recebe input nenhum.
import { z } from 'zod'

const Dependency = z.object({
    status: z.enum(['up', 'down', 'disabled']),
    latencyMs: z.number().nullable(),
})

export const HealthResponse = z.object({
    success: z.literal(true),
    message: z.string(),
    healthy: z.boolean(),
    dependencies: z.object({ database: Dependency, cache: Dependency, queue: Dependency, sip: Dependency }),
    process: z.object({
        uptimeSeconds: z.number(),
        memoryMb: z.object({ rss: z.number(), heapUsed: z.number() }),
    }),
    requests: z.object({
        total: z.number(),
        windowSize: z.number(),
        statusCodes: z.object({ '2xx': z.number(), '3xx': z.number(), '4xx': z.number(), '5xx': z.number() }),
        latencyMs: z.object({ p50: z.number(), p90: z.number(), p95: z.number(), p99: z.number(), max: z.number() }),
    }),
})

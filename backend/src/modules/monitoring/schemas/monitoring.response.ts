// Respostas do monitoramento.
import { z } from 'zod'
import { paginatedResponse } from '../../../schemas/responses'

const state = z.enum(['up', 'down', 'online', 'offline'])

export const TrunkStatusSchema = z.object({
    id: z.string(),
    name: z.string(),
    host: z.string(),
    port: z.number(),
    // nulo até a primeira sonda (tronco recém-criado)
    state: z.enum(['up', 'down']).nullable(),
    since: z.string().nullable(),
    checkedAt: z.string().nullable(),
    // motivo da queda (só quando caído)
    detail: z.string().nullable(),
    // últimas 24 h em 48 blocos de 30 min (do mais antigo ao mais novo); `unknown` = ainda sem dado
    uptime: z.object({
        percent: z.number().nullable(),
        blocks: z.array(z.enum(['up', 'down', 'unknown'])),
    }),
    // chamadas de saída não atendidas nas últimas 24 h em que este foi o último tronco tentado
    failedCalls24h: z.number(),
    // últimas mudanças de estado (24 h), da mais nova para a mais antiga
    recentChanges: z.array(
        z.object({
            at: z.string(),
            state: z.enum(['up', 'down']),
            previousSeconds: z.number().nullable(),
        }),
    ),
})

export const OverviewResponse = z.object({
    success: z.literal(true),
    message: z.string(),
    overview: z.object({
        trunks: z.array(TrunkStatusSchema),
        extensions: z.object({ online: z.number(), offline: z.number(), total: z.number() }),
        // última vez que o worker conferiu; nulo se nunca rodou (worker parado)
        lastCheckAt: z.string().nullable(),
    }),
})

export const ExtensionStatusSchema = z.object({
    sipAccountId: z.string(),
    username: z.string(),
    sipUri: z.string(),
    tenantId: z.string(),
    tenantName: z.string(),
    state: z.enum(['online', 'offline']),
    since: z.string(),
    // IP e porta de onde o telefone registrou
    address: z.string().nullable(),
    userAgent: z.string().nullable(),
})
export const ExtensionListResponse = paginatedResponse(ExtensionStatusSchema)

export const MonitorEventSchema = z.object({
    id: z.number(),
    entityType: z.enum(['trunk', 'extension']),
    entityId: z.string(),
    name: z.string(),
    tenantId: z.string().nullable(),
    state,
    at: z.string(),
    previousSeconds: z.number().nullable(),
    detail: z.string().nullable(),
})
export const MonitorEventListResponse = paginatedResponse(MonitorEventSchema)

export const TenantGroupSchema = z.object({
    tenantId: z.string(),
    tenantName: z.string(),
    online: z.number(),
    offline: z.number(),
    total: z.number(),
})
export const TenantGroupListResponse = paginatedResponse(TenantGroupSchema)

const serviceStatus = z.enum(['up', 'degraded', 'down', 'disabled'])

export const InfraResponse = z.object({
    success: z.literal(true),
    message: z.string(),
    infra: z.object({
        services: z.array(
            z.object({
                key: z.string(),
                name: z.string(),
                status: serviceStatus,
                latencyMs: z.number().nullable(),
                detail: z.string().nullable(),
                detailParams: z.record(z.string(), z.number()).optional(),
            }),
        ),
        cdrQueue: z.object({
            status: serviceStatus,
            messages: z.number().nullable(),
            consumers: z.number().nullable(),
            warnAt: z.number(),
        }),
        kamailio: z.object({
            uptimeSeconds: z.number().nullable(),
            activeChannels: z.number().nullable(),
            requestsPerSecond: z.number().nullable(),
            requests: z.number().nullable(),
            replies: z.number().nullable(),
            dropped: z.number().nullable(),
            errors: z.number().nullable(),
            memory: z.object({ totalBytes: z.number(), usedBytes: z.number() }).nullable(),
            pikeMaxHits: z.number().nullable(),
            authFailLimit: z.number(),
        }),
        network: z.object({
            // mídia retransmitida pelo RTPengine; nulo se a porta de controle não responde
            media: z
                .object({
                    sessions: z.number().nullable(),
                    bytesPerSecond: z.number().nullable(),
                    packetsPerSecond: z.number().nullable(),
                    errorsPerSecond: z.number().nullable(),
                    relayedBytes: z.number().nullable(),
                    relayedPackets: z.number().nullable(),
                    packetErrors: z.number().nullable(),
                    packetsLost: z.number().nullable(),
                })
                .nullable(),
            // placas de rede do host (Linux); nulo onde não há /proc/net/dev
            host: z
                .object({
                    rxBytes: z.number(),
                    txBytes: z.number(),
                    rxBytesPerSecond: z.number().nullable(),
                    txBytesPerSecond: z.number().nullable(),
                })
                .nullable(),
        }),
        security: z.object({
            banned: z.array(z.object({ ip: z.string() })),
            authFailures: z.array(z.object({ ip: z.string(), failures: z.number(), blocked: z.boolean() })),
            traffic: z.array(z.object({ ip: z.string(), hits: z.number(), banned: z.boolean() })),
        }),
        api: z.object({
            uptimeSeconds: z.number(),
            memoryMb: z.object({ rss: z.number(), heapUsed: z.number() }),
            requests: z.object({
                total: z.number(),
                windowSize: z.number(),
                statusCodes: z.object({ '2xx': z.number(), '3xx': z.number(), '4xx': z.number(), '5xx': z.number() }),
                latencyMs: z.object({
                    p50: z.number(),
                    p90: z.number(),
                    p95: z.number(),
                    p99: z.number(),
                    max: z.number(),
                }),
            }),
        }),
        checkedAt: z.string(),
    }),
})

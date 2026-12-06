// Saúde da infraestrutura: dependências (Postgres, Redis, RabbitMQ, Kamailio, RTPengine, worker), fila de CDR, tráfego SIP,
// IPs banidos ou com falha de autenticação e uso de memória. Tudo lido na hora, sem gravar nada; o painel faz polling.
import { sql } from 'drizzle-orm'
import { redis } from '../../cache/redis-client'
import { db } from '../../db/client'
import { env } from '../../lib/env'
import { getQueueInfo } from '../../lib/infra/rabbitmq'
import { getRequestMetrics } from '../../lib/monitoring/metrics'
import { runProbe, safeRead } from '../../lib/monitoring/probe'
import { CDR_QUEUE } from '../cdrs/cdrs.queue'
import { callRpc } from '../kamailio/kamailio.rpc'
import type { DetailCode } from './monitoring.detail'
import { createRateTracker, queryRtpengineStats, readHostNetwork } from './monitoring.infra.net'
import {
    parseHtable,
    parseMaxHits,
    parsePikeTop,
    parseRtpengines,
    parseShm,
    parseStats,
} from './monitoring.infra.parse'
import { HEARTBEAT_KEY } from './monitoring.service'

const TIMEOUT_MS = 3000
// Fila de CDR com mais que isso esperando é sinal de worker parado ou Postgres lento.
export const CDR_QUEUE_WARN = 100

type Status = 'up' | 'degraded' | 'down' | 'disabled'
type Service = {
    key: string
    name: string
    status: Status
    latencyMs: number | null
    // código de `DETAIL_TEXT` (o painel traduz) e parâmetros da frase
    detail: DetailCode | null
    detailParams?: Record<string, number>
}

const service = (
    key: string,
    name: string,
    status: Status,
    latencyMs: number | null,
    detail: DetailCode | null = null,
    detailParams?: Record<string, number>,
): Service => ({
    key,
    name,
    status,
    latencyMs,
    detail,
    ...(detailParams && { detailParams }),
})

const probed = async (
    key: string,
    name: string,
    fn: () => Promise<unknown>,
    downDetail: DetailCode,
): Promise<Service> => {
    const result = await runProbe(key, fn, TIMEOUT_MS)
    return service(key, name, result.status, result.latencyMs, result.status === 'down' ? downDetail : null)
}

// Taxa de requisições SIP por segundo: diferença entre duas leituras seguidas (guardada no processo da API).
let lastSample: { at: number; requests: number } | null = null
const requestsPerSecond = (requests: number, now = Date.now()) => {
    const previous = lastSample
    lastSample = { at: now, requests }
    if (!previous || now <= previous.at || requests < previous.requests) return null
    return Math.round(((requests - previous.requests) / ((now - previous.at) / 1000)) * 10) / 10
}

const hostRate = createRateTracker()

const readKamailio = async () => {
    const [uptime, shm, stats, ipban, authfail, pike, rtp, dialogs] = await Promise.all([
        safeRead('core.uptime', () => callRpc('core.uptime'), TIMEOUT_MS),
        safeRead('core.shmmem', () => callRpc('core.shmmem'), TIMEOUT_MS),
        safeRead(
            'stats',
            () => callRpc('stats.get_statistics', ['rcv_requests', 'rcv_replies', 'drop_requests', 'err_requests']),
            TIMEOUT_MS,
        ),
        safeRead('ipban', () => callRpc('htable.dump', ['ipban']), TIMEOUT_MS),
        safeRead('authfail', () => callRpc('htable.dump', ['authfail']), TIMEOUT_MS),
        safeRead('pike', () => callRpc('pike.top'), TIMEOUT_MS),
        safeRead('rtpengine', () => callRpc('rtpengine.show', ['all']), TIMEOUT_MS),
        safeRead('dialogs', () => callRpc('dlg.stats_active'), TIMEOUT_MS),
    ])
    return { uptime, shm, stats, ipban, authfail, pike, rtp, dialogs }
}

export const getInfraHealth = async () => {
    const [postgres, cache, rabbit, kamailio, lastCheck, cdrQueue, raw, media, host] = await Promise.all([
        probed('postgres', 'PostgreSQL', () => db.execute(sql`select 1`), 'postgres_down'),
        probed('redis', 'Redis', () => redis.ping(), 'redis_down'),
        queueProbe(),
        probed('kamailio', 'Kamailio', () => callRpc('core.uptime'), 'kamailio_down'),
        redis.get(HEARTBEAT_KEY).catch(() => null),
        getQueueInfo(CDR_QUEUE),
        readKamailio(),
        safeRead('rtpengine.stats', () => queryRtpengineStats(), TIMEOUT_MS),
        readHostNetwork(),
    ])

    const rtpengines = parseRtpengines(raw.rtp)
    const rtpActive = rtpengines.filter((item) => item.active && !item.disabled).length
    const rtpStatus: Status =
        kamailio.status === 'down' || raw.rtp === null
            ? 'down'
            : rtpActive === 0
              ? 'down'
              : rtpActive < rtpengines.length
                ? 'degraded'
                : 'up'

    const lastCheckAt = lastCheck ? new Date(Number(lastCheck)) : null
    const workerStale = !lastCheckAt || Date.now() - lastCheckAt.getTime() > env.MONITOR_POLL_SECONDS * 4000
    const worker = service('worker', 'Worker', workerStale ? 'down' : 'up', null, workerStale ? 'worker_stale' : null)

    const stats = parseStats(raw.stats)
    const rcvRequests = stats['core:rcv_requests'] ?? null
    const shm = parseShm(raw.shm)
    const uptimeSeconds =
        raw.uptime && typeof raw.uptime === 'object'
            ? Number((raw.uptime as { uptime?: unknown }).uptime) || null
            : null
    const activeChannels =
        raw.dialogs && typeof raw.dialogs === 'object' ? Number((raw.dialogs as { all?: unknown }).all) || 0 : null

    const banned = parseHtable(raw.ipban).map((row) => ({ ip: row.key }))
    const authFailures = parseHtable(raw.authfail)
        .map((row) => ({ ip: row.key, failures: Number(row.value) || 0 }))
        .sort((a, b) => b.failures - a.failures)
        .map((row) => ({ ...row, blocked: row.failures > env.AUTH_FAIL_LIMIT }))
    const bannedIps = new Set(banned.map((row) => row.ip))
    const traffic = parsePikeTop(raw.pike)
        .slice(0, 20)
        .map((row) => ({ ...row, banned: bannedIps.has(row.ip) }))

    const queueStatus: Status =
        cdrQueue === null
            ? 'down'
            : cdrQueue.consumers === 0
              ? 'down'
              : cdrQueue.messages > CDR_QUEUE_WARN
                ? 'degraded'
                : 'up'
    const services = [
        postgres,
        cache,
        rabbit,
        kamailio,
        service(
            'rtpengine',
            'RTPengine',
            rtpStatus,
            null,
            rtpStatus === 'up' ? null : rtpengines.length ? 'rtpengine_partial' : 'rtpengine_none',
            rtpengines.length ? { active: rtpActive, total: rtpengines.length } : undefined,
        ),
        worker,
    ]
    const mem = process.memoryUsage()
    return {
        services,
        cdrQueue: {
            status: queueStatus,
            messages: cdrQueue?.messages ?? null,
            consumers: cdrQueue?.consumers ?? null,
            warnAt: CDR_QUEUE_WARN,
        },
        kamailio: {
            uptimeSeconds,
            activeChannels,
            requestsPerSecond: rcvRequests === null ? null : requestsPerSecond(rcvRequests),
            requests: rcvRequests,
            replies: stats['core:rcv_replies'] ?? null,
            dropped: stats['core:drop_requests'] ?? null,
            errors: stats['core:err_requests'] ?? null,
            memory: shm,
            pikeMaxHits: parseMaxHits(raw.pike),
            authFailLimit: env.AUTH_FAIL_LIMIT,
        },
        network: {
            media,
            host: host
                ? {
                      rxBytes: host.rxBytes,
                      txBytes: host.txBytes,
                      ...(() => {
                          const [rx, tx] = hostRate([host.rxBytes, host.txBytes]) ?? []
                          return { rxBytesPerSecond: rx ?? null, txBytesPerSecond: tx ?? null }
                      })(),
                  }
                : null,
        },
        security: { banned, authFailures, traffic },
        api: {
            uptimeSeconds: Math.round(process.uptime()),
            memoryMb: { rss: Math.round(mem.rss / 1048576), heapUsed: Math.round(mem.heapUsed / 1048576) },
            requests: getRequestMetrics(),
        },
        checkedAt: new Date().toISOString(),
    }
}

const queueProbe = async (): Promise<Service> => {
    if (!env.RABBITMQ_URL) return service('rabbitmq', 'RabbitMQ', 'disabled', null)
    const start = performance.now()
    const info = await getQueueInfo(CDR_QUEUE)
    if (!info) return service('rabbitmq', 'RabbitMQ', 'down', null, 'rabbitmq_down')
    return service('rabbitmq', 'RabbitMQ', 'up', Math.round((performance.now() - start) * 100) / 100)
}

// Desbanir um IP (htable ipban) e zerar as falhas de autenticação dele: libera cliente legítimo travado sem esperar o prazo.
// Idempotente: chave que já expirou não é erro.
const deleteKey = (table: string, ip: string) =>
    callRpc('htable.delete', [table, ip]).catch((error: unknown) => {
        if (!String(error).includes('Key not found')) throw error
    })

export const unbanIp = async (ip: string) => {
    await Promise.all([deleteKey('ipban', ip), deleteKey('authfail', ip)])
}

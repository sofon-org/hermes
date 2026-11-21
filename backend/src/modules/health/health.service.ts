// Checagem de liveness/readiness: confirma que DB, Redis, RabbitMQ e Kamailio respondem (com latência de cada um), não só que o processo
// Fastify tá de pé. Junta métricas do processo e percentis de latência das requisições (lib/metrics.ts).
import { sql } from 'drizzle-orm'
import { redis } from '../../cache/redis-client'
import { db } from '../../db/client'
import { env } from '../../lib/env'
import { getConnection } from '../../lib/infra/rabbitmq'
import { getRequestMetrics } from '../../lib/monitoring/metrics'
import { runProbe } from '../../lib/monitoring/probe'
import { callRpc } from '../kamailio/kamailio.rpc'

type DependencyStatus = 'up' | 'down' | 'disabled'
type Dependency = { status: DependencyStatus; latencyMs: number | null }

const CHECK_TIMEOUT_MS = 3000

const probe = (name: string, fn: () => Promise<unknown>): Promise<Dependency> => runProbe(name, fn, CHECK_TIMEOUT_MS)

const checkDatabase = () => probe('postgres', () => db.execute(sql`select 1`))
const checkCache = () => probe('redis', () => redis.ping())
// Sem RABBITMQ_URL a fila não é usada: não derruba o health.
const checkQueue = async (): Promise<Dependency> =>
    env.RABBITMQ_URL ? probe('rabbitmq', () => getConnection()) : { status: 'disabled', latencyMs: null }

// Kamailio fora não derruba a API (o painel continua de pé), mas aparece no health.
const checkSip = () => probe('kamailio', () => callRpc('core.uptime'))

export const check = async () => {
    const [database, cache, queue, sip] = await Promise.all([checkDatabase(), checkCache(), checkQueue(), checkSip()])
    const healthy = database.status === 'up' && cache.status === 'up' && queue.status !== 'down'
    const mem = process.memoryUsage()
    return {
        healthy,
        dependencies: { database, cache, queue, sip },
        process: {
            uptimeSeconds: Math.round(process.uptime()),
            memoryMb: { rss: Math.round(mem.rss / 1048576), heapUsed: Math.round(mem.heapUsed / 1048576) },
        },
        requests: getRequestMetrics(),
    }
}

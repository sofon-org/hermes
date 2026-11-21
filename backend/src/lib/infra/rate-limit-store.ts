// Store de rate limit no Redis pro @fastify/rate-limit, reaproveita o client singleton (lib/redis-client.ts) em vez
// de instalar ioredis só pra isso (o plugin só tem store built-in pra ioredis, este é o adapter pra node-redis).
import { redis } from '../../cache/redis-client'

// Mesmo script Lua do RedisStore oficial do @fastify/rate-limit: INCR atômico + PEXPIRE só na primeira
// requisição da janela (ou quando já excedeu e continueExceeding tá ligado), senão só lê o PTTL restante.
const INCR_SCRIPT = `
local key = KEYS[1]
local timeWindow = tonumber(ARGV[1])
local max = tonumber(ARGV[2])
local continueExceeding = ARGV[3] == 'true'

local current = redis.call('INCR', key)

if current == 1 or (continueExceeding and current > max) then
    redis.call('PEXPIRE', key, timeWindow)
    return {current, timeWindow}
end

return {current, redis.call('PTTL', key)}
`

type IncrCallback = (error: Error | null, result?: { current: number; ttl: number }) => void

export class RedisRateLimitStore {
    private continueExceeding: boolean
    private prefix: string

    constructor(globalParams: { continueExceeding?: boolean }) {
        this.continueExceeding = globalParams.continueExceeding ?? false
        this.prefix = 'ratelimit:'
    }

    incr(key: string, callback: IncrCallback, timeWindow: number, max: number) {
        redis
            .eval(INCR_SCRIPT, {
                keys: [this.prefix + key],
                arguments: [String(timeWindow), String(max), String(this.continueExceeding)],
            })
            .then((result) => {
                const [current, ttl] = result as [number, number]
                callback(null, { current, ttl })
            })
            .catch((error) => callback(error as Error))
    }

    // O .d.ts do @fastify/rate-limit declara `path`/`prefix`, desatualizado em relação ao index.js, que de fato passa `routeInfo`.
    child(routeOptions: { routeInfo?: { method?: string; url?: string }; path?: string; prefix?: string }) {
        const store = new RedisRateLimitStore({ continueExceeding: this.continueExceeding })
        store.prefix = `${this.prefix}${routeOptions.routeInfo?.method ?? ''}${routeOptions.routeInfo?.url ?? ''}-`
        return store
    }
}

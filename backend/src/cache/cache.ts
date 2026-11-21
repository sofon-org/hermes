// Helpers genéricos de cache Redis, cada módulo cuida só do namespace da própria chave/TTL em *.cache.ts.
// Client bruto vem de lib/redis-client.ts (módulo separado, ver comentário lá), não é reexportado daqui.
import { logger } from '../lib/logging/logger'
import { redis } from './redis-client'

// JSON do cache sem confiar no conteúdo: valor corrompido (ou que não passa no `guard`) vira miss (null) e quem lê cai no banco.
// O motivo sai no log (sem o valor, que pode ter dado de cliente); `key` identifica de onde veio.
export const parseCached = <T>(
    raw: string | null,
    options: { key?: string; guard?: (value: unknown) => value is T } = {},
): T | null => {
    if (!raw) return null
    let value: unknown
    try {
        value = JSON.parse(raw)
    } catch (err) {
        logger.warn({ event: 'cache.corrupt', key: options.key, reason: 'json', err })
        return null
    }
    if (options.guard && !options.guard(value)) {
        logger.warn({ event: 'cache.corrupt', key: options.key, reason: 'shape' })
        return null
    }
    return value as T
}

export const cacheGet = async <T>(key: string): Promise<T | null> => parseCached<T>(await redis.get(key), { key })

export const cacheSet = async (key: string, value: unknown, ttlSeconds: number) => {
    await redis.set(key, JSON.stringify(value), { EX: ttlSeconds })
}

export const cacheDel = async (key: string) => {
    await redis.del(key)
}

// Versões que não derrubam a requisição quando o Redis cai: a leitura vira miss (cai no banco), a escrita e a invalidação só
// registram o aviso. Para o cache de leitura quente, onde o banco é a fonte da verdade.
export const cacheGetSafe = async <T>(key: string): Promise<T | null> => {
    try {
        return await cacheGet<T>(key)
    } catch (error) {
        logger.warn({ event: 'cache.read_failed', key, err: error })
        return null
    }
}

export const cacheSetSafe = async (key: string, value: unknown, ttlSeconds: number) => {
    try {
        await cacheSet(key, value, ttlSeconds)
    } catch (error) {
        logger.warn({ event: 'cache.write_failed', key, err: error })
    }
}

export const cacheDelSafe = async (key: string) => {
    try {
        await cacheDel(key)
    } catch (error) {
        logger.warn({ event: 'cache.invalidate_failed', key, err: error })
    }
}

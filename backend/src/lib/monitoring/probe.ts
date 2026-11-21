// Sonda de dependência com tempo limite, usada pelo /health e pelo motor de alertas. Quem falha vira `down` (ou `null`),
// mas o motivo (timeout, recusou conexão) vai para o log, que é o que diferencia os casos.
import { logger } from '../logging/logger'

export type ProbeResult = { status: 'up' | 'down'; latencyMs: number | null }

export const withTimeout = <T>(promise: Promise<T>, timeoutMs: number) => {
    let timer: ReturnType<typeof setTimeout>
    const timeout = new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('timeout')), timeoutMs)
    })
    return Promise.race([promise, timeout]).finally(() => clearTimeout(timer))
}

export const runProbe = async (name: string, fn: () => Promise<unknown>, timeoutMs: number): Promise<ProbeResult> => {
    const start = performance.now()
    try {
        await withTimeout(fn(), timeoutMs)
        return { status: 'up', latencyMs: Math.round((performance.now() - start) * 100) / 100 }
    } catch (err) {
        logger.warn({ event: 'probe.failed', probe: name, err })
        return { status: 'down', latencyMs: null }
    }
}

// Leitura opcional: falha vira `null` (o dado some do painel) e fica registrada em debug.
export const safeRead = async <T>(name: string, fn: () => Promise<T>, timeoutMs: number): Promise<T | null> => {
    try {
        return await withTimeout(fn(), timeoutMs)
    } catch (err) {
        logger.debug({ event: 'probe.read_failed', read: name, err })
        return null
    }
}

// Versão instalada (package.json da imagem) e aviso de versão nova: lê o package.json da main no GitHub, com cache no Redis.
import pkg from '../../../package.json'
import { cacheGetSafe, cacheSetSafe } from '../../cache/cache'
import { env } from '../../lib/env'
import { logger } from '../../lib/logging/logger'

const CACHE_KEY = 'system:latest-version'
const TTL_OK_SECONDS = 3600
// falha também entra no cache, curto, para não bater no GitHub (60 req/h sem token) a cada abertura do painel
const TTL_FAIL_SECONDS = 300
const FETCH_TIMEOUT_MS = 5000

const parts = (version: string) =>
    version
        .replace(/^v/, '')
        .split('.')
        .map((n) => Number.parseInt(n, 10) || 0)

// true quando `latest` é maior que `current` (compara major, minor e patch como números)
export const isNewer = (latest: string, current: string) => {
    const [a, b] = [parts(latest), parts(current)]
    for (let i = 0; i < Math.max(a.length, b.length); i++) {
        const diff = (a[i] ?? 0) - (b[i] ?? 0)
        if (diff !== 0) return diff > 0
    }
    return false
}

const fetchLatest = async (): Promise<string | null> => {
    try {
        const res = await fetch(
            `https://api.github.com/repos/${env.GITHUB_REPO}/contents/backend/package.json?ref=main`,
            {
                headers: {
                    accept: 'application/vnd.github.raw+json',
                    'user-agent': 'hermes',
                },
                signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
            },
        )
        if (!res.ok) {
            logger.warn({ event: 'system.version_check_failed', status: res.status })
            return null
        }
        const { version } = (await res.json()) as { version?: unknown }
        return typeof version === 'string' ? version : null
    } catch (err) {
        logger.warn({ event: 'system.version_check_failed', err })
        return null
    }
}

export const getVersionInfo = async () => {
    let cached = await cacheGetSafe<{ latest: string | null }>(CACHE_KEY)
    if (!cached) {
        cached = { latest: await fetchLatest() }
        await cacheSetSafe(CACHE_KEY, cached, cached.latest ? TTL_OK_SECONDS : TTL_FAIL_SECONDS)
    }
    const current = pkg.version
    return { current, latest: cached.latest, updateAvailable: cached.latest ? isNewer(cached.latest, current) : false }
}

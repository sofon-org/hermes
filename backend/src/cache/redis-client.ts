// Client Redis bruto (singleton), separado de cache.ts de propósito: rate-limit-store.ts e
// auth.middleware.ts usam o client direto (métodos que cacheGet/Set/Del não cobrem), então precisam de um
// módulo próprio, senão um mock.module('./cache') de teste unitário (que só stuba cacheGet/Set/Del)
// vazaria um `redis` stub vazio pra dentro deles quando a suíte completa roda.
// Conecta no import (top-level await) de propósito: nenhum comando roda antes de a conexão existir, seja na API, no worker,
// nos scripts ou nos testes. Conexão preguiçosa exigiria `await getRedis()` em todo consumidor (ver "Convenções de código").
import { createClient } from 'redis'
import { env } from '../lib/env'
import { logger } from '../lib/logging/logger'

export const redis = createClient({ url: env.REDIS_URL })
redis.on('error', (err) => logger.error({ event: 'redis.error', err }))
await redis.connect()

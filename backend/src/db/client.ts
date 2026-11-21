// Singleton do Drizzle sobre o driver Bun.SQL nativo, sem client Postgres externo.
// Pool por processo: sem `idleTimeout` o Bun nunca fecha conexão ociosa e `max` vale 10 (API + worker = 20 paradas).
import { drizzle } from 'drizzle-orm/bun-sql'
import { env } from '../lib/env'
import * as schema from './schema'

export const db = drizzle({
    connection: { url: env.DATABASE_URL, max: env.DB_POOL_MAX, idleTimeout: env.DB_IDLE_TIMEOUT_SECONDS },
    schema,
})

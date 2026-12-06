// Primeiro acesso do servidor: cria o super_admin, o plano de rotas inicial e as configurações globais numa transação só.
// Só funciona com o banco sem nenhum usuário; depois disso a rota responde 404, como se não existisse.
import { timingSafeEqual } from 'node:crypto'
import { count, sql } from 'drizzle-orm'
import { db } from '../../db/client'
import { routePlans, users } from '../../db/schema'
import { env } from '../../lib/env'
import { AppError, rethrowUniqueConflict } from '../../lib/errors'
import { logger } from '../../lib/logging/logger'
import { requireReturned } from '../../lib/rows'
import { hashPassword } from '../../lib/security/password'
import { SETTING_KEYS, saveSettings } from '../system/system.settings'
import type { BootstrapInput } from './schemas/bootstrap.schema'

// trava de sessão do Postgres: dois pedidos simultâneos não criam dois super_admin
const LOCK_ID = 42_001
const NOT_AVAILABLE = 'bootstrap.unavailable'

// Em produção o token é obrigatório: sem ele, quem chegasse primeiro ao servidor novo viraria super_admin.
const tokenRequired = () => Boolean(env.BOOTSTRAP_TOKEN) || env.NODE_ENV === 'production'

const assertToken = (token: string | undefined) => {
    if (!tokenRequired()) return
    if (!env.BOOTSTRAP_TOKEN) throw new AppError('bootstrap.token_not_set', 500)
    const expected = Buffer.from(env.BOOTSTRAP_TOKEN)
    const given = Buffer.from(token ?? '')
    if (given.length !== expected.length || !timingSafeEqual(given, expected))
        throw new AppError('bootstrap.token_invalid', 403)
}

export const getStatus = async () => {
    const [row] = await db.select({ total: count() }).from(users)
    return { needed: (row?.total ?? 0) === 0, tokenRequired: tokenRequired() }
}

export const runBootstrap = async (input: BootstrapInput, token: string | undefined) => {
    // antes de qualquer consulta pesada: sistema já configurado não revela nada
    if (!(await getStatus()).needed) throw new AppError(NOT_AVAILABLE, 404)
    assertToken(token)
    const password = await hashPassword(input.password)
    try {
        const user = await db.transaction(async (tx) => {
            await tx.execute(sql`SELECT pg_advisory_xact_lock(${LOCK_ID})`)
            const [row] = await tx.select({ total: count() }).from(users)
            if ((row?.total ?? 0) > 0) throw new AppError(NOT_AVAILABLE, 404)

            const created = requireReturned(
                await tx
                    .insert(users)
                    .values({ email: input.email, name: input.name, role: 'super_admin', isOwner: true, password })
                    .returning({ id: users.id, email: users.email }),
            )
            const plan = requireReturned(
                await tx.insert(routePlans).values({ name: input.routePlanName }).returning({ id: routePlans.id }),
            )
            await saveSettings(tx, {
                [SETTING_KEYS.sipBaseDomain]: input.sipBaseDomain,
                [SETTING_KEYS.defaultRoutePlanId]: plan.id,
                [SETTING_KEYS.bootstrappedAt]: new Date().toISOString(),
            })
            return created
        })
        logger.warn({ event: 'bootstrap.completed', userId: user.id })
        return user
    } catch (error) {
        rethrowUniqueConflict(error, 'bootstrap.conflict')
    }
}

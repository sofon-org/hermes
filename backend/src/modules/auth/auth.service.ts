// Regras de sessão: login, renovação por refresh token com rotação, logout e busca do usuário da requisição.
import { createId } from '@paralleldrive/cuid2'
import { eq } from 'drizzle-orm'
import { db } from '../../db/client'
import { tenants, users } from '../../db/schema'
import { AppError } from '../../lib/errors'
import { logger } from '../../lib/logging/logger'
import { getDummyHash, verifyPassword } from '../../lib/security/password'
import { getTokenTtl, signToken, verifyToken } from '../../lib/security/tokens'
import * as AuthCache from './auth.cache'
import type { AuthUser } from './auth.types'
import type { LoginInput } from './schemas/login.schema'

export type { AuthUser } from './auth.types'

const INVALID_CREDENTIALS = 'auth.invalid_credentials'
const INVALID_SESSION = 'auth.invalid_session'

type UserWithTenant = { user: typeof users.$inferSelect; tenantStatus: string | null; tenantTimezone: string | null }

const toAuthUser = ({ user, tenantTimezone }: UserWithTenant): AuthUser => ({
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    tenantId: user.tenantId,
    isOwner: user.isOwner,
    tenantTimezone,
})

// Usuário ativo e, se tiver tenant, tenant ativo: tenant bloqueado (inadimplência) também perde o painel.
const isUsable = ({ user, tenantStatus }: UserWithTenant) =>
    user.status === 'active' && (user.tenantId === null || tenantStatus === 'active')

const selectWithTenant = () =>
    db
        .select({ user: users, tenantStatus: tenants.status, tenantTimezone: tenants.timezone })
        .from(users)
        .leftJoin(tenants, eq(tenants.id, users.tenantId))

const issueTokens = async (userId: string, familyId: string) => {
    const [access, refresh] = await Promise.all([
        signToken({ type: 'access', userId, familyId }),
        signToken({ type: 'refresh', userId, familyId }),
    ])
    await AuthCache.storeRefresh(refresh.jti, userId, refresh.ttl)
    return { access, refresh }
}

const loadActiveUser = async (userId: string): Promise<AuthUser | null> => {
    const [row] = await selectWithTenant().where(eq(users.id, userId)).limit(1)
    return row && isUsable(row) ? toAuthUser(row) : null
}

// Usuário da requisição, cache-first (users:auth:<id>). Bloqueio vale no máximo depois do TTL, ou na hora com invalidateUser.
export const findActiveUser = async (userId: string): Promise<AuthUser | null> => {
    const cached = await AuthCache.getCachedUser(userId)
    if (cached) return cached
    const user = await loadActiveUser(userId)
    if (user) await AuthCache.setCachedUser(user)
    return user
}

export const invalidateUser = (userId: string) => AuthCache.deleteCachedUser(userId)

export const login = async (input: LoginInput) => {
    const [row] = await selectWithTenant().where(eq(users.email, input.email)).limit(1)

    // verifica a senha mesmo sem usuário (hash descartável) para o tempo de resposta não revelar se o e-mail existe.
    const passwordMatches = await verifyPassword(input.password, row?.user.password ?? (await getDummyHash()))
    if (!row || !passwordMatches) throw new AppError(INVALID_CREDENTIALS, 401)

    // só depois de provar a senha: quem não sabe a senha não descobre o status da conta.
    if (!isUsable(row)) throw new AppError('auth.account_blocked', 403)

    await db.update(users).set({ lastLoginAt: new Date() }).where(eq(users.id, row.user.id))
    return { user: toAuthUser(row), tokens: await issueTokens(row.user.id, createId()) }
}

// Rotação: o refresh usado é consumido e um par novo sai na mesma família. Refresh já consumido aparecendo de novo é
// reuso de token roubado (ou antigo): a sessão inteira cai.
export const refresh = async (refreshToken: string) => {
    const claims = await verifyToken(refreshToken, 'refresh')
    if (!claims) {
        logger.warn({ event: 'auth.refresh_rejected', reason: 'invalid_token' })
        throw new AppError(INVALID_SESSION, 401)
    }
    if (await AuthCache.isRevoked(claims)) {
        logger.warn({ event: 'auth.refresh_rejected', reason: 'revoked', userId: claims.userId })
        throw new AppError(INVALID_SESSION, 401)
    }
    if (!(await AuthCache.consumeRefresh(claims.jti))) {
        logger.warn({ event: 'auth.refresh_rejected', reason: 'reused', userId: claims.userId })
        await AuthCache.revokeFamily(claims.familyId, getTokenTtl('refresh'))
        throw new AppError(INVALID_SESSION, 401)
    }

    // direto do banco (sem cache): renovar é raro e é a checagem que garante que o bloqueio pega.
    const user = await loadActiveUser(claims.userId)
    if (!user) {
        logger.warn({ event: 'auth.refresh_rejected', reason: 'inactive_user', userId: claims.userId })
        await Promise.all([
            AuthCache.revokeFamily(claims.familyId, getTokenTtl('refresh')),
            AuthCache.deleteCachedUser(claims.userId),
        ])
        throw new AppError(INVALID_SESSION, 401)
    }
    await AuthCache.setCachedUser(user)
    return { user, tokens: await issueTokens(user.id, claims.familyId) }
}

export const revokeAllSessions = (userId: string) => AuthCache.revokeUserSessions(userId, getTokenTtl('refresh'))

// Sempre "dá certo": quem já está deslogado continua deslogado. Invalida só o que for válido.
export const logout = async (tokens: { accessToken?: string; refreshToken?: string }) => {
    const [access, refreshClaims] = await Promise.all([
        tokens.accessToken ? verifyToken(tokens.accessToken, 'access') : null,
        tokens.refreshToken ? verifyToken(tokens.refreshToken, 'refresh') : null,
    ])
    if (access) await AuthCache.revokeAccess(access.jti, access.expiresAt - Math.floor(Date.now() / 1000))
    if (refreshClaims) await AuthCache.deleteRefresh(refreshClaims.jti)
}

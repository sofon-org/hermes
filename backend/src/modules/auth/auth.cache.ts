// Estado de sessão no Redis, indexado pelo jti dos JWT. Namespace `auth:` (nunca apagar por cache:migrate sem querer,
// apagar essas chaves desloga todo mundo).
//
// - auth:refresh:<jti>        allowlist do refresh token: existe = ainda não foi usado. Consumido (GETDEL) ao renovar,
//                             então cada refresh token vale uma vez só (rotação).
// - auth:revoked:<jti>        blacklist de access token (logout), com TTL igual ao que sobra da vida do token.
// - auth:revoked-family:<fid> sessão inteira derrubada (reuso de refresh detectado), TTL = vida do refresh token.
// - auth:valid-after:<uid>    marca (ms) de "derrubar todas as sessões" do usuário: token emitido antes dela é recusado.
//                             TTL = vida do refresh token, depois disso nenhum token antigo existe mais.
// - users:auth:<id>           usuário autenticado em cache (id, email, name, role, avatarKey), TTL curto. Fora do `auth:` de
//                             propósito: é cache de dado, pode ser limpo por cache:migrate sem derrubar sessões.

import { parseCached } from '../../cache/cache'
import { redis } from '../../cache/redis-client'
import { env } from '../../lib/env'
import type { TokenClaims } from '../../lib/security/tokens'
import type { AuthUser } from './auth.types'

const refreshKey = (jti: string) => `auth:refresh:${jti}`
const revokedKey = (jti: string) => `auth:revoked:${jti}`
const revokedFamilyKey = (familyId: string) => `auth:revoked-family:${familyId}`
const validAfterKey = (userId: string) => `auth:valid-after:${userId}`
const userKey = (userId: string) => `users:auth:${userId}`

export const storeRefresh = async (jti: string, userId: string, ttlSeconds: number) => {
    await redis.set(refreshKey(jti), userId, { EX: ttlSeconds })
}

// Atômico (GETDEL): de dois requests com o mesmo refresh token só um recebe o valor, o outro recebe null.
export const consumeRefresh = async (jti: string) => redis.getDel(refreshKey(jti))

export const deleteRefresh = async (jti: string) => {
    await redis.del(refreshKey(jti))
}

export const revokeAccess = async (jti: string, ttlSeconds: number) => {
    // token já expirado não precisa entrar na blacklist, o JWT já é recusado pela expiração.
    if (ttlSeconds > 0) await redis.set(revokedKey(jti), '1', { EX: ttlSeconds })
}

export const revokeFamily = async (familyId: string, ttlSeconds: number) => {
    await redis.set(revokedFamilyKey(familyId), '1', { EX: ttlSeconds })
}

export const revokeUserSessions = async (userId: string, ttlSeconds: number) => {
    await redis.set(validAfterKey(userId), String(Date.now()), { EX: ttlSeconds })
}

// Uma ida só ao Redis para checar o token, a sessão dele e a marca de "todas as sessões" do usuário.
export const isRevoked = async (claims: Pick<TokenClaims, 'jti' | 'familyId' | 'userId' | 'issuedAtMs'>) => {
    const [token, family, validAfter] = await redis.mGet([
        revokedKey(claims.jti),
        revokedFamilyKey(claims.familyId),
        validAfterKey(claims.userId),
    ])
    return token !== null || family !== null || (validAfter !== null && claims.issuedAtMs < Number(validAfter))
}

export const getCachedUser = async (userId: string) => {
    return parseCached<AuthUser>(await redis.get(userKey(userId)))
}

// Só usuário ativo entra no cache (ver AuthService.findActiveUser): inexistente, bloqueado e inativo sempre vão ao banco.
export const setCachedUser = async (user: AuthUser) => {
    await redis.set(userKey(user.id), JSON.stringify(user), { EX: env.USER_CACHE_TTL_SECONDS })
}

export const deleteCachedUser = async (userId: string) => {
    await redis.del(userKey(userId))
}

// Guards de autenticação para onRequest. Sempre async (mesmo sem await) para o erro lançado cair no handler global.
import type { FastifyReply, FastifyRequest } from 'fastify'
import { SUPER_ADMIN_ROLE, TENANT_ADMIN_ROLES } from '../../lib/domain/roles'
import { AppError } from '../../lib/errors'
import { type TokenClaims, verifyToken } from '../../lib/security/tokens'
import * as AuthCache from './auth.cache'
import { ACCESS_COOKIE } from './auth.cookies'
import * as AuthService from './auth.service'

declare module 'fastify' {
    interface FastifyRequest {
        user?: AuthService.AuthUser
        claims?: TokenClaims
    }
}

// Sessão do access token do cookie (assinatura, validade, jti e sessão não revogados) com o usuário atual, então bloquear
// um usuário ou o tenant dele vale na hora (com invalidateUser) ou no TTL do cache. Lança 401 sem sessão válida.
export const resolveSession = async (req: FastifyRequest) => {
    const token = req.cookies[ACCESS_COOKIE]
    const claims = token ? await verifyToken(token, 'access') : null
    if (!claims) throw new AppError('auth.unauthenticated', 401)
    if (await AuthCache.isRevoked(claims)) throw new AppError('auth.unauthenticated', 401)
    const user = await AuthService.findActiveUser(claims.userId)
    if (!user) throw new AppError('auth.unauthenticated', 401)
    return { user, claims }
}

export const authenticate = async (req: FastifyRequest, _reply: FastifyReply) => {
    const { user, claims } = await resolveSession(req)
    req.user = user
    req.claims = claims
}

// Usuário da sessão para os controllers. O `authenticate` do onRequest já garante `req.user`, aqui só estreita o tipo.
export const requireActor = (req: FastifyRequest): AuthService.AuthUser => {
    if (!req.user) throw new AppError('auth.unauthenticated', 401)
    return req.user
}

export const requireRole = (...roles: AuthService.AuthUser['role'][]) => {
    return async (req: FastifyRequest, _reply: FastifyReply) => {
        if (!req.user || !roles.includes(req.user.role)) throw new AppError('auth.forbidden', 403)
    }
}

// Infra global (operadoras, troncos, rotas, tenants): só a equipe interna.
export const superAdminOnly = [authenticate, requireRole(SUPER_ADMIN_ROLE)]
// Escrita em recurso de tenant: super_admin ou admin (o service confere que é o próprio tenant).
export const tenantAdminOnly = [authenticate, requireRole(...TENANT_ADMIN_ROLES)]

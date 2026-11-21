// Controllers de auth: leem o cookie e o corpo, chamam o service e escrevem os cookies. Token nunca vai no corpo.
import { AppError, withErrorHandling } from '../../lib/errors'
import { ACCESS_COOKIE, clearAuthCookies, REFRESH_COOKIE, setAuthCookies } from './auth.cookies'
import { requireActor } from './auth.middleware'
import * as AuthService from './auth.service'
import { LoginSchema } from './schemas/login.schema'

export const login = withErrorHandling(async (req, reply) => {
    const { user, tokens } = await AuthService.login(LoginSchema.parse(req.body))
    setAuthCookies(reply, tokens)
    return reply.send({ success: true, message: 'Login realizado', user })
})

// Refresh recusado limpa os cookies para o front cair no login em vez de tentar de novo.
export const refresh = withErrorHandling(async (req, reply) => {
    try {
        const refreshToken = req.cookies[REFRESH_COOKIE]
        if (!refreshToken) throw new AppError('Sessão inválida ou expirada', 401)
        const { user, tokens } = await AuthService.refresh(refreshToken)
        setAuthCookies(reply, tokens)
        return reply.send({ success: true, message: 'Sessão renovada', user })
    } catch (error) {
        clearAuthCookies(reply)
        throw error
    }
})

export const logout = withErrorHandling(async (req, reply) => {
    await AuthService.logout({ accessToken: req.cookies[ACCESS_COOKIE], refreshToken: req.cookies[REFRESH_COOKIE] })
    clearAuthCookies(reply)
    return reply.send({ success: true, message: 'Logout realizado' })
})

export const logoutAll = withErrorHandling(async (req, reply) => {
    await AuthService.revokeAllSessions(requireActor(req).id)
    clearAuthCookies(reply)
    return reply.send({ success: true, message: 'Todas as sessões encerradas' })
})

export const me = withErrorHandling(async (req, reply) =>
    reply.send({ success: true, message: 'Usuário autenticado', user: requireActor(req) }),
)

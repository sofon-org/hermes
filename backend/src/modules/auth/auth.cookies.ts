// Cookies de sessão. Os tokens só trafegam em cookie httpOnly (JavaScript do front nunca lê), nunca no corpo da resposta.
// O refresh cookie tem path restrito a /api/v1/auth, então o navegador só o envia nas rotas de sessão e não em toda requisição.
import type { FastifyReply } from 'fastify'
import { env } from '../../lib/env'
import { API_PREFIX } from '../../lib/http/api-prefix'

export const ACCESS_COOKIE = 'access_token'
export const REFRESH_COOKIE = 'refresh_token'
const REFRESH_COOKIE_PATH = `${API_PREFIX}/auth`

const baseOptions = () => ({
    httpOnly: true,
    // secure só em produção: em dev o front roda em http://localhost e o navegador descartaria o cookie.
    secure: env.NODE_ENV === 'production',
    // lax: não é enviado em POST vindo de outro site, que é a defesa contra CSRF nas rotas de escrita.
    sameSite: 'lax' as const,
})

export const setAuthCookies = (
    reply: FastifyReply,
    tokens: { access: { token: string; ttl: number }; refresh: { token: string; ttl: number } },
) => {
    reply.setCookie(ACCESS_COOKIE, tokens.access.token, { ...baseOptions(), path: '/', maxAge: tokens.access.ttl })
    reply.setCookie(REFRESH_COOKIE, tokens.refresh.token, {
        ...baseOptions(),
        path: REFRESH_COOKIE_PATH,
        maxAge: tokens.refresh.ttl,
    })
}

export const clearAuthCookies = (reply: FastifyReply) => {
    reply.clearCookie(ACCESS_COOKIE, { ...baseOptions(), path: '/' })
    reply.clearCookie(REFRESH_COOKIE, { ...baseOptions(), path: REFRESH_COOKIE_PATH })
}

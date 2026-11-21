// Rotas de sessão. login, refresh e logout são públicas (a credencial é o corpo ou o cookie), me exige access token.
import type { FastifyInstance } from 'fastify'
import { errors, messageResponse } from '../../schemas/responses'
import * as AuthController from './auth.controller'
import { authenticate } from './auth.middleware'
import { AuthUserResponse } from './schemas/auth.response'
import { LoginSchema } from './schemas/login.schema'

const tags = ['Auth']

export async function authRoutes(router: FastifyInstance) {
    // Segundo limite do login, por e-mail: ataque distribuído em vários IPs contra a mesma conta não escapa.
    const loginEmailLimit = router.rateLimit({
        max: 5,
        timeWindow: '1 minute',
        keyGenerator: (req) => {
            const email = (req.body as { email?: unknown } | null)?.email
            return typeof email === 'string' && email ? `login-email:${email.trim().toLowerCase()}` : req.ip
        },
    })

    router.post(
        '/login',
        {
            config: { rateLimit: { max: 10, timeWindow: '1 minute' } },
            preHandler: loginEmailLimit,
            schema: {
                tags,
                summary: 'Login por e-mail e senha, grava os tokens em cookies httpOnly',
                body: LoginSchema,
                response: {
                    200: AuthUserResponse,
                    400: errors[400],
                    401: errors[401],
                    403: errors[403],
                    429: errors[429],
                },
            },
        },
        AuthController.login,
    )

    router.post(
        '/refresh',
        {
            config: { rateLimit: { max: 30, timeWindow: '1 minute' } },
            schema: {
                tags,
                summary: 'Renova o par de tokens pelo cookie de refresh (rotação, cada refresh vale uma vez)',
                response: { 200: AuthUserResponse, 401: errors[401], 429: errors[429] },
            },
        },
        AuthController.refresh,
    )

    router.post(
        '/logout',
        {
            schema: {
                tags,
                summary: 'Encerra a sessão: revoga o access token, invalida o refresh e limpa os cookies',
                response: { 200: messageResponse },
            },
        },
        AuthController.logout,
    )

    router.post(
        '/logout-all',
        {
            onRequest: [authenticate],
            schema: {
                tags,
                summary: 'Encerra todas as sessões do usuário, em todos os dispositivos',
                security: [{ cookieAuth: [] }],
                response: { 200: messageResponse, 401: errors[401] },
            },
        },
        AuthController.logoutAll,
    )

    router.get(
        '/me',
        {
            onRequest: [authenticate],
            schema: {
                tags,
                summary: 'Usuário da sessão atual',
                security: [{ cookieAuth: [] }],
                response: { 200: AuthUserResponse, 401: errors[401] },
            },
        },
        AuthController.me,
    )
}

// Rotas públicas do primeiro acesso (/bootstrap). Só valem com o sistema sem nenhum usuário.
import type { FastifyInstance } from 'fastify'
import { responses } from '../../schemas/responses'
import { AuthUserResponse } from '../auth/schemas/auth.response'
import * as BootstrapController from './bootstrap.controller'
import { BootstrapStatusResponse } from './schemas/bootstrap.response'
import { bootstrapSchema } from './schemas/bootstrap.schema'

const tags = ['Bootstrap']

export async function bootstrapRoutes(router: FastifyInstance) {
    router.get(
        '/status',
        {
            config: { rateLimit: { max: 60, timeWindow: '1 minute' } },
            schema: {
                tags,
                summary: 'Se o servidor ainda precisa do primeiro acesso (nenhum usuário cadastrado)',
                response: responses({ 200: BootstrapStatusResponse }, []),
            },
        },
        BootstrapController.status,
    )
    router.post(
        '/',
        {
            config: { rateLimit: { max: 5, timeWindow: '1 minute' } },
            schema: {
                tags,
                summary:
                    'Primeiro acesso: cria o super_admin, o plano de rotas inicial e o domínio SIP base (header x-bootstrap-token quando exigido)',
                body: bootstrapSchema,
                response: responses({ 201: AuthUserResponse }, [400, 403, 404, 409, 429, 500]),
            },
        },
        BootstrapController.run,
    )
}

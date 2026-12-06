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
                summary: 'Whether the server still needs the first access (no user registered)',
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
                    'First access: creates the super_admin, the initial route plan and the base SIP domain (x-bootstrap-token header when required)',
                body: bootstrapSchema,
                response: responses({ 201: AuthUserResponse }, [400, 403, 404, 409, 429, 500]),
            },
        },
        BootstrapController.run,
    )
}

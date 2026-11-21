// Rota HTTP de health, pública (sem onRequest guard) e sem rate limit próprio, orquestrador chama em alta frequência.
import type { FastifyInstance } from 'fastify'
import * as HealthController from './health.controller'
import { HealthResponse } from './schemas/health.response'

export async function healthRoutes(router: FastifyInstance) {
    router.get(
        '/health',
        {
            config: { rateLimit: false },
            schema: {
                tags: ['Health'],
                response: { 200: HealthResponse, 503: HealthResponse },
            },
        },
        HealthController.getHealth,
    )
}

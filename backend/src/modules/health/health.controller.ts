// Controller de health: expõe status de DB, Redis, RabbitMQ e Kamailio e métricas pro healthcheck do orquestrador.
import type { FastifyReply, FastifyRequest } from 'fastify'
import { withErrorHandling } from '../../lib/errors'
import * as HealthService from './health.service'

export const getHealth = withErrorHandling(async (_req: FastifyRequest, reply: FastifyReply) => {
    const { healthy, ...rest } = await HealthService.check()
    return reply
        .status(healthy ? 200 : 503)
        .send({ success: true, message: healthy ? 'Saudável' : 'Dependência indisponível', healthy, ...rest })
})

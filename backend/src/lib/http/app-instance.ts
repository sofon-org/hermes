// Tipo do app Fastify raiz: o logger é o pino próprio (`loggerInstance` em server.ts), não o FastifyBaseLogger.
import type { FastifyInstance, RawReplyDefaultExpression, RawRequestDefaultExpression, RawServerDefault } from 'fastify'
import type { logger } from '../logging/logger'

export type AppInstance = FastifyInstance<
    RawServerDefault,
    RawRequestDefaultExpression,
    RawReplyDefaultExpression,
    typeof logger
>

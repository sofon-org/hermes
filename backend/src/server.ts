// Bootstrap do Fastify: plugins, docs (Swagger + Scalar), error handler global e registro dos módulos de rota.
import compress from '@fastify/compress'
import cookie from '@fastify/cookie'
import cors from '@fastify/cors'
import helmet from '@fastify/helmet'
import rateLimit from '@fastify/rate-limit'
import fastifySwagger from '@fastify/swagger'
import { createId } from '@paralleldrive/cuid2'
import ScalarApiReference from '@scalar/fastify-api-reference'
import Fastify from 'fastify'
import { jsonSchemaTransform, serializerCompiler, validatorCompiler } from 'fastify-type-provider-zod'
import { assertEnv, env } from './lib/env'
import { AppError, handleError } from './lib/errors'
import { API_PREFIX } from './lib/http/api-prefix'
import { parseOrigins } from './lib/http/origins'
import { closeRabbit } from './lib/infra/rabbitmq'
import { RedisRateLimitStore } from './lib/infra/rate-limit-store'
import { logger } from './lib/logging/logger'
import { recordRequest } from './lib/monitoring/metrics'
import { authRoutes } from './modules/auth/auth.routes'
import { blockedDestinationsRoutes } from './modules/blocked-destinations/blocked-destinations.routes'
import { bootstrapRoutes } from './modules/bootstrap/bootstrap.routes'
import { cdrsRoutes } from './modules/cdrs/cdrs.routes'
import { didsRoutes } from './modules/dids/dids.routes'
import { fraudAlertsRoutes } from './modules/fraud-alerts/fraud-alerts.routes'
import { healthRoutes } from './modules/health/health.routes'
import { ixcRoutes } from './modules/ixc/ixc.routes'
import { metricsRoutes } from './modules/metrics/metrics.routes'
import { monitoringRoutes } from './modules/monitoring/monitoring.routes'
import { outboundRoutesRoutes, routePlansRoutes } from './modules/route-plans/route-plans.routes'
import { sipAccountsRoutes } from './modules/sip-accounts/sip-accounts.routes'
import { systemRoutes } from './modules/system/system.routes'
import { tenantsRoutes } from './modules/tenants/tenants.routes'
import { trunkGroupsRoutes } from './modules/trunk-groups/trunk-groups.routes'
import { trunkRatesRoutes } from './modules/trunk-rates/trunk-rates.routes'
import { trunksRoutes } from './modules/trunks/trunks.routes'
import { usageRoutes } from './modules/usage/usage.routes'
import { usersRoutes } from './modules/users/users.routes'

export const rateLimitError = (_req: unknown, context: { ttl: number }) =>
    new AppError('http.rate_limited', 429, { params: { seconds: Math.ceil(context.ttl / 1000) } })

export async function buildApp() {
    // cuid2 no req.id: com N réplicas o contador padrão do Fastify colidiria no grep por x-request-id.
    const app = Fastify({
        loggerInstance: logger,
        genReqId: () => createId(),
        trustProxy: env.TRUST_PROXY as boolean | string[],
    })

    app.setValidatorCompiler(validatorCompiler)
    app.setSerializerCompiler(serializerCompiler)

    // CORS_ORIGIN vazia = permissivo (só dev).
    await app.register(cors, {
        origin: parseOrigins(env.CORS_ORIGIN).length > 0 ? parseOrigins(env.CORS_ORIGIN) : true,
        credentials: true,
        methods: ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    })
    await app.register(cookie)
    await app.register(compress, { global: true, threshold: 1024, encodings: ['br', 'gzip'] })

    // Store no Redis: com N réplicas um store local deixaria o limite real em max x réplicas.
    await app.register(rateLimit, {
        max: env.RATE_LIMIT_MAX,
        allowList: env.RATE_LIMIT_DISABLED ? () => true : env.RATE_LIMIT_ALLOWLIST,
        timeWindow: '1 minute',
        store: RedisRateLimitStore,
        errorResponseBuilder: rateLimitError,
    })

    // Docs só fora de produção, fora do escopo do helmet (o Scalar usa script inline que o CSP bloquearia).
    if (env.NODE_ENV !== 'production') {
        await app.register(fastifySwagger, {
            openapi: {
                info: { title: 'hermes', version: '1.0.0' },
                components: {
                    securitySchemes: { cookieAuth: { type: 'apiKey', in: 'cookie', name: 'access_token' } },
                },
            },
            transform: jsonSchemaTransform,
        })
        await app.register(ScalarApiReference, { routePrefix: '/docs' })
    }

    app.setErrorHandler((error, req, reply) => handleError(reply, error, req))
    app.addHook('onResponse', async (_req, reply) => recordRequest(reply.elapsedTime, reply.statusCode))

    await app.register(async (api) => {
        await api.register(helmet, {
            // API só devolve JSON: bloqueia tudo por padrão.
            contentSecurityPolicy: {
                directives: {
                    defaultSrc: ["'none'"],
                    frameAncestors: ["'none'"],
                    baseUri: ["'none'"],
                    formAction: ["'none'"],
                },
            },
            referrerPolicy: { policy: 'no-referrer' },
            crossOriginOpenerPolicy: { policy: 'same-origin' },
            crossOriginResourcePolicy: { policy: 'same-origin' },
            frameguard: { action: 'deny' },
            hsts: { maxAge: 31536000, includeSubDomains: true, preload: false },
        })
        api.addHook('onSend', async (_req, reply, payload) => {
            if (!reply.hasHeader('cache-control')) reply.header('cache-control', 'no-store')
            return payload
        })
        await api.register(healthRoutes)

        await api.register(
            async (v1) => {
                await v1.register(bootstrapRoutes, { prefix: '/bootstrap' })
                await v1.register(authRoutes, { prefix: '/auth' })
                await v1.register(usersRoutes, { prefix: '/users' })
                await v1.register(tenantsRoutes, { prefix: '/tenants' })
                await v1.register(usageRoutes, { prefix: '/tenants/:tenantId/usage' })
                await v1.register(sipAccountsRoutes, { prefix: '/tenants/:tenantId/sip-accounts' })
                await v1.register(didsRoutes, { prefix: '/dids' })
                await v1.register(trunksRoutes, { prefix: '/trunks' })
                await v1.register(trunkRatesRoutes, { prefix: '/trunks/:trunkId/rates' })
                await v1.register(trunkGroupsRoutes, { prefix: '/trunk-groups' })
                await v1.register(routePlansRoutes, { prefix: '/route-plans' })
                await v1.register(outboundRoutesRoutes, { prefix: '/route-plans/:routePlanId/routes' })
                await v1.register(blockedDestinationsRoutes, { prefix: '/blocked-destinations' })
                await v1.register(fraudAlertsRoutes, { prefix: '/fraud-alerts' })
                await v1.register(cdrsRoutes, { prefix: '/cdrs' })
                await v1.register(metricsRoutes, { prefix: '/metrics' })
                await v1.register(monitoringRoutes, { prefix: '/monitoring' })
                await v1.register(ixcRoutes, { prefix: '/ixc' })
                await v1.register(systemRoutes, { prefix: '/system' })
            },
            { prefix: API_PREFIX },
        )
    })

    return app
}

// SIGTERM e SIGINT: fecha o Fastify (drena requests em voo) antes de sair. Só o primeiro sinal desliga.
const closing = new WeakSet<object>()
export const shutdown = async (app: { close: () => Promise<unknown> }, signal: string) => {
    logger.info({ event: 'server.shutdown', signal })
    if (closing.has(app)) return
    closing.add(app)
    await app.close()
    await closeRabbit()
    process.exit(0)
}

export const start = async (port = env.PORT) => {
    assertEnv()
    const app = await buildApp()
    await app.listen({ port, host: '0.0.0.0' })
    for (const signal of ['SIGTERM', 'SIGINT'] as const) process.on(signal, () => void shutdown(app, signal))
    return app
}

if (import.meta.main) await start()

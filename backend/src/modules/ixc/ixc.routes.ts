// Rota da integração IXC (/ixc). Só super_admin: roda a sincronização na hora, em vez de esperar o worker.
import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { AppError, withErrorHandling } from '../../lib/errors'
import { responses, cookieSecurity as security } from '../../schemas/responses'
import { superAdminOnly } from '../auth/auth.middleware'
import { ixcConfigured } from './ixc.client'
import { syncTenants } from './ixc.sync'

const SyncResponse = z.object({
    success: z.literal(true),
    message: z.string(),
    result: z.object({
        checked: z.number(),
        unreadable: z.number(),
        blocked: z.array(z.string()),
        unblocked: z.array(z.string()),
        aborted: z.boolean(),
    }),
})

const sync = withErrorHandling(async (_req, reply) => {
    if (!ixcConfigured()) throw new AppError('Integração IXC não configurada (IXC_BASE_URL e IXC_TOKEN)', 422)
    const result = await syncTenants()
    if (!result) throw new AppError('Sincronização já em andamento, tente de novo em instantes', 409)
    return reply.send({
        success: true,
        message: result.aborted ? 'Sincronização abortada pela trava de segurança' : 'Sincronizado',
        result,
    })
})

export async function ixcRoutes(router: FastifyInstance) {
    router.post(
        '/sync',
        {
            onRequest: superAdminOnly,
            config: { rateLimit: { max: 6, timeWindow: '1 minute' } },
            schema: {
                tags: ['IXC'],
                summary: 'Sincroniza agora o status dos tenants com o contrato no IXC',
                security,
                response: responses({ 200: SyncResponse }, [401, 403, 409, 422, 429]),
            },
        },
        sync,
    )
}

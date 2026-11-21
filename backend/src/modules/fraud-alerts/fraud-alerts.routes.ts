// Rotas dos alertas de fraude (/fraud-alerts). Só a equipe interna.
import type { FastifyInstance } from 'fastify'
import { responses, cookieSecurity as security } from '../../schemas/responses'
import { superAdminOnly } from '../auth/auth.middleware'
import * as FraudAlertsController from './fraud-alerts.controller'
import { FraudAlertListResponse } from './schemas/fraud-alert.response'
import { listFraudAlertsQuerySchema } from './schemas/fraud-alert.schema'

export async function fraudAlertsRoutes(router: FastifyInstance) {
    router.get(
        '/',
        {
            onRequest: superAdminOnly,
            schema: {
                tags: ['Fraud alerts'],
                summary: 'Lista alertas de fraude (conta que passou do limite de chamadas por minuto)',
                security,
                querystring: listFraudAlertsQuerySchema,
                response: responses({ 200: FraudAlertListResponse }, [400, 401, 403]),
            },
        },
        FraudAlertsController.list,
    )
}

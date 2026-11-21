// Controllers dos alertas de fraude.
import { withErrorHandling } from '../../lib/errors'
import * as FraudAlertsService from './fraud-alerts.service'
import { listFraudAlertsQuerySchema } from './schemas/fraud-alert.schema'

export const list = withErrorHandling(async (req, reply) => {
    const result = await FraudAlertsService.listFraudAlerts(listFraudAlertsQuerySchema.parse(req.query))
    return reply.send({ success: true, message: 'Alertas de fraude listados', ...result })
})

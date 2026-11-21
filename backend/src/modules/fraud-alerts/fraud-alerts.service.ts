// Alerta de fraude (fase 4): o worker lê os contadores do Kamailio, grava um alerta por conta por minuto e publica o evento
// `fraud.alert` no RabbitMQ (para quem quiser consumir: e-mail, Telegram, bloqueio automático no futuro).
import { and, count, desc, eq, inArray, type SQL } from 'drizzle-orm'
import { db } from '../../db/client'
import { fraudAlerts, sipAccounts } from '../../db/schema'
import { env } from '../../lib/env'
import { EXCHANGE, publishConfirmedTo } from '../../lib/infra/queue'
import { getPublishChannel } from '../../lib/infra/rabbitmq'
import { logFailure } from '../../lib/logging/log-failure'
import { logger } from '../../lib/logging/logger'
import { pageWindow, paginate } from '../../lib/pagination'
import { callRpc } from '../kamailio/kamailio.rpc'
import { overLimit, parseCallRates } from './fraud-alerts.scanner'
import type { ListFraudAlertsQuery } from './schemas/fraud-alert.schema'

export const FRAUD_ROUTING_KEY = 'fraud.alert'

const toPublic = (row: typeof fraudAlerts.$inferSelect) => ({
    id: row.id,
    tenantId: row.tenantId,
    sipAccountId: row.sipAccountId,
    callsPerMinute: row.callsPerMinute,
    windowStart: row.windowStart.toISOString(),
    createdAt: row.createdAt.toISOString(),
})

export const scanCallRates = async () => {
    const suspects = overLimit(parseCallRates(await callRpc('htable.dump', ['callrate'])), env.FRAUD_CALLS_PER_MINUTE)
    if (suspects.length === 0) return 0

    // tenant de cada conta (conta apagada no meio do caminho some daqui e o alerta é descartado)
    const accounts = await db
        .select({ id: sipAccounts.id, tenantId: sipAccounts.tenantId })
        .from(sipAccounts)
        .where(inArray(sipAccounts.id, [...new Set(suspects.map((suspect) => suspect.sipAccountId))]))
    const tenantOf = new Map(accounts.map((account) => [account.id, account.tenantId]))
    const values = suspects.flatMap((suspect) => {
        const tenantId = tenantOf.get(suspect.sipAccountId)
        if (!tenantId) return []
        return [
            {
                tenantId,
                sipAccountId: suspect.sipAccountId,
                callsPerMinute: suspect.calls,
                windowStart: new Date(suspect.minute * 60_000),
            },
        ]
    })
    if (values.length === 0) return 0

    // o mesmo minuto aparece em várias leituras: só o primeiro vira alerta
    const created = await db.insert(fraudAlerts).values(values).onConflictDoNothing().returning()
    for (const alert of created) {
        logger.error({ event: 'fraud.alert', ...toPublic(alert) })
        try {
            await publishConfirmedTo(await getPublishChannel(), EXCHANGE, FRAUD_ROUTING_KEY, toPublic(alert))
        } catch (error) {
            logFailure('fraud.alert_publish_failed', error, { alertId: alert.id })
        }
    }
    return created.length
}

export const listFraudAlerts = async (query: ListFraudAlertsQuery) => {
    const filters: SQL[] = []
    if (query.tenantId) filters.push(eq(fraudAlerts.tenantId, query.tenantId))
    if (query.sipAccountId) filters.push(eq(fraudAlerts.sipAccountId, query.sipAccountId))
    const where = filters.length ? and(...filters) : undefined
    const window = pageWindow(query)
    const page = await paginate(
        db
            .select()
            .from(fraudAlerts)
            .where(where)
            .orderBy(desc(fraudAlerts.createdAt))
            .limit(window.take)
            .offset(window.skip),
        db.select({ total: count() }).from(fraudAlerts).where(where),
        window,
    )
    return { ...page, records: page.records.map(toPublic) }
}

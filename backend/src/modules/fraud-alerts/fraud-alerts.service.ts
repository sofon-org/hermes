// Alerta de fraude (fase 4): o worker lê os contadores do Kamailio, grava um alerta por conta por minuto e publica o evento
// `fraud.alert` no RabbitMQ (para quem quiser consumir: e-mail, Telegram, bloqueio automático no futuro).
import { and, count, desc, eq, gt, inArray, isNotNull, type SQL, sql } from 'drizzle-orm'
import { db } from '../../db/client'
import { cdrs } from '../../db/external/cdrs'
import { fraudAlerts, sipAccounts, tenants } from '../../db/schema'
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
    kind: row.kind,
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
    return publishCreated(await db.insert(fraudAlerts).values(values).onConflictDoNothing().returning())
}

// Registra no log e publica `fraud.alert` para cada alerta novo; devolve quantos foram.
const publishCreated = async (created: (typeof fraudAlerts.$inferSelect)[]) => {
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

// Destino bloqueado: mais que isso num minuto é varredura de destinos (ADR-0026).
export const DESTINATION_SCAN_THRESHOLD = 5
// Janela relida a cada ciclo: cobre vários ciclos do worker, o unique (conta, tipo, janela) evita alerta repetido.
const REFUSAL_LOOKBACK_MINUTES = 5

// Alertas derivados das recusas que o Kamailio gravou no CDR (block_reason): limite por minuto que recusou e conta
// varrendo destinos bloqueados. CPS não gera alerta (pico curto é comum em discador, a recusa já protege).
// Um alerta por conta por dia local: o início do dia no fuso do tenant é a janela.
const scanMinutesCap = async () => {
    const dayStart = sql<string>`date_trunc('day', ${cdrs.startedAt} AT TIME ZONE ${tenants.timezone}) AT TIME ZONE ${tenants.timezone}`
    const rows = await db
        .select({
            tenantId: cdrs.tenantId,
            sipAccountId: cdrs.sipAccountId,
            windowStart: sql<Date>`${dayStart}`.mapWith(cdrs.startedAt),
            total: count(),
        })
        .from(cdrs)
        .innerJoin(tenants, eq(tenants.id, cdrs.tenantId))
        .where(
            and(
                eq(cdrs.blockReason, 'minutes_cap'),
                isNotNull(cdrs.sipAccountId),
                gt(cdrs.startedAt, sql`now() - interval '2 days'`),
            ),
        )
        .groupBy(cdrs.tenantId, cdrs.sipAccountId, tenants.timezone, dayStart)
    return rows.flatMap(({ tenantId, sipAccountId, windowStart: start, total }) =>
        tenantId && sipAccountId
            ? [{ tenantId, sipAccountId, kind: 'minutes_cap' as const, total, windowStart: start }]
            : [],
    )
}

export const scanRefusals = async () => {
    const windowStart = sql<string>`date_trunc('minute', ${cdrs.startedAt})`
    const windows = async (reason: 'rate_limit' | 'destination', minimum: number) =>
        db
            .select({
                tenantId: cdrs.tenantId,
                sipAccountId: cdrs.sipAccountId,
                windowStart: sql<Date>`${windowStart}`.mapWith(cdrs.startedAt),
                total: count(),
            })
            .from(cdrs)
            .where(
                and(
                    eq(cdrs.blockReason, reason),
                    isNotNull(cdrs.tenantId),
                    isNotNull(cdrs.sipAccountId),
                    gt(cdrs.startedAt, sql`now() - make_interval(mins => ${REFUSAL_LOOKBACK_MINUTES})`),
                ),
            )
            .groupBy(cdrs.tenantId, cdrs.sipAccountId, windowStart)
            .having(sql`count(*) > ${minimum}`)
    const [rateLimited, scanning] = await Promise.all([
        windows('rate_limit', 0),
        windows('destination', DESTINATION_SCAN_THRESHOLD),
    ])
    const capped = await scanMinutesCap()
    const values = [
        ...capped,
        ...rateLimited.map((row) => ({ ...row, kind: 'rate_limit' as const })),
        ...scanning.map((row) => ({ ...row, kind: 'destination' as const })),
    ].flatMap(({ tenantId, sipAccountId, windowStart: start, total, kind }) =>
        tenantId && sipAccountId ? [{ tenantId, sipAccountId, kind, callsPerMinute: total, windowStart: start }] : [],
    )
    if (values.length === 0) return 0
    return publishCreated(await db.insert(fraudAlerts).values(values).onConflictDoNothing().returning())
}

export const listFraudAlerts = async (query: ListFraudAlertsQuery) => {
    const filters: SQL[] = []
    if (query.tenantId) filters.push(eq(fraudAlerts.tenantId, query.tenantId))
    if (query.sipAccountId) filters.push(eq(fraudAlerts.sipAccountId, query.sipAccountId))
    if (query.kind) filters.push(eq(fraudAlerts.kind, query.kind))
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

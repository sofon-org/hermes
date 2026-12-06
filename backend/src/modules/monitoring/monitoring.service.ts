// Monitoramento de troncos e ramais. O worker roda `runMonitoringCycle` a cada MONITOR_POLL_SECONDS: lê o estado no Kamailio
// (sonda OPTIONS do dispatcher e registros do usrloc), compara com o guardado, grava as mudanças como eventos e avisa por
// webhook. O painel só lê o que o ciclo gravou.

import { and, count, desc, eq, gte, ilike, inArray, isNull, lt, or, type SQL, sql } from 'drizzle-orm'
import { redis } from '../../cache/redis-client'
import { db } from '../../db/client'
import { cdrs } from '../../db/external/cdrs'
import { monitorEvents, monitorState, sipAccounts, tenants, trunks } from '../../db/schema'
import { env } from '../../lib/env'
import { getQueueInfo } from '../../lib/infra/rabbitmq'
import { logger } from '../../lib/logging/logger'
import { pageWindow, paginate } from '../../lib/pagination'
import { CDR_QUEUE } from '../cdrs/cdrs.queue'
import { callRpc } from '../kamailio/kamailio.rpc'
import { sendAlert } from './monitoring.alerts'
import { detailText } from './monitoring.detail'
import { parseRegistrations, parseTrunkProbes } from './monitoring.parse'
import { formatSeconds, keyOf, type Observed, planTransitions, type Stored } from './monitoring.plan'
import { buildUptime, WINDOW_HOURS } from './monitoring.uptime'
import type { ListEventsQuery, ListExtensionsQuery, ListTenantGroupsQuery } from './schemas/monitoring.schema'

const iso = (date: Date | null) => date?.toISOString() ?? null

const parseExtensionDetail = (detail: string | null) => {
    try {
        const parsed = JSON.parse(detail ?? '{}') as { address?: string | null; userAgent?: string | null }
        return { address: parsed.address ?? null, userAgent: parsed.userAgent ?? null }
    } catch {
        return { address: null, userAgent: null }
    }
}

// Sem nenhum tronco o dispatcher não tem conjunto de destinos e o RPC responde erro: aqui isso é "lista vazia", não falha.
const callRpcOrEmpty = (method: string) =>
    callRpc(method).catch((error: unknown) => {
        if (error instanceof Error && /No Destination Sets/.test(error.message)) return {}
        throw error
    })

// O que existe e deveria estar no ar: troncos ativos (sondados) e contas SIP ativas com senha (registram). Conta por IP não
// registra, então não entra.
const observe = async (): Promise<Observed[]> => {
    const [dispatcher, locations] = await Promise.all([callRpcOrEmpty('dispatcher.list'), callRpc('ul.dump')])
    const probes = parseTrunkProbes(dispatcher)
    const registrations = parseRegistrations(locations)
    const [activeTrunks, accounts] = await Promise.all([
        db
            .select({ id: trunks.id, name: trunks.name, host: trunks.host, port: trunks.port })
            .from(trunks)
            .where(eq(trunks.status, 'active')),
        db
            .select({
                id: sipAccounts.id,
                username: sipAccounts.username,
                tenantId: sipAccounts.tenantId,
                domain: tenants.sipDomain,
            })
            .from(sipAccounts)
            .innerJoin(tenants, eq(tenants.id, sipAccounts.tenantId))
            .where(and(eq(sipAccounts.status, 'active'), eq(sipAccounts.authType, 'digest'))),
    ])
    const observed: Observed[] = []
    for (const trunk of activeTrunks) {
        const probe = probes.get(trunk.id)
        // ainda sem sonda (tronco criado há instantes, antes do reload do dispatcher): não chuta estado
        if (!probe) continue
        observed.push({
            entityType: 'trunk',
            entityId: trunk.id,
            name: trunk.name,
            tenantId: null,
            state: probe.up ? 'up' : 'down',
            detail: probe.up ? null : 'trunk_no_options',
        })
    }
    for (const account of accounts) {
        const registration = registrations.get(`${account.username}@${account.domain}`.toLowerCase())
        observed.push({
            entityType: 'extension',
            entityId: account.id,
            name: `${account.username}@${account.domain}`,
            tenantId: account.tenantId,
            state: registration ? 'online' : 'offline',
            detail: registration ? JSON.stringify(registration) : null,
        })
    }
    return observed
}

// Um ciclo por vez: se o RPC demora mais que o intervalo, a rodada seguinte espera em vez de gravar por cima.
let cycleRunning = false
export const HEARTBEAT_KEY = 'monitor:heartbeat'

export const runMonitoringCycle = async () => {
    if (cycleRunning) return 0
    cycleRunning = true
    try {
        return await cycle()
    } finally {
        cycleRunning = false
    }
}

const cycle = async () => {
    const now = new Date()
    const observed = await observe()
    const rows = await db.select().from(monitorState)
    const stored = new Map<string, Stored>(rows.map((row) => [keyOf(row.entityType, row.entityId), row]))
    const { events, upserts } = planTransitions(stored, observed, now)

    await db.transaction(async (tx) => {
        if (events.length > 0) await tx.insert(monitorEvents).values(events)
        for (let start = 0; start < upserts.length; start += 500) {
            await tx
                .insert(monitorState)
                .values(
                    upserts.slice(start, start + 500).map((item) => ({
                        entityType: item.entityType,
                        entityId: item.entityId,
                        state: item.state,
                        since: item.since,
                        checkedAt: now,
                        detail: item.detail,
                    })),
                )
                .onConflictDoUpdate({
                    target: [monitorState.entityType, monitorState.entityId],
                    set: {
                        state: sql`excluded.state`,
                        since: sql`excluded.since`,
                        checkedAt: sql`excluded.checked_at`,
                        detail: sql`excluded.detail`,
                    },
                })
        }
        // entidade apagada ou inativada some do monitoramento (checkedAt antigo = não foi vista nesta rodada)
        await tx.delete(monitorState).where(lt(monitorState.checkedAt, now))
    })
    // batimento do worker: sem tronco nem ramal não há monitor_state, e o painel acharia o worker parado
    await redis.set(HEARTBEAT_KEY, String(now.getTime()))
    await notify(events)
    return events.length
}

// Tronco: um aviso por mudança. Ramal: só queda em massa (muitos juntos), porque um telefone desligado à noite é normal.
const notify = async (events: Awaited<ReturnType<typeof planTransitions>>['events']) => {
    const lines: string[] = []
    for (const event of events) {
        if (event.entityType !== 'trunk') continue
        lines.push(
            event.state === 'down'
                ? `🔴 Trunk ${event.name} is down${event.detail ? `: ${detailText(event.detail)}` : ''}`
                : `🟢 Trunk ${event.name} is back${event.previousSeconds ? ` (was down for ${formatSeconds(event.previousSeconds)})` : ''}`,
        )
    }
    const dropped = events.filter((event) => event.entityType === 'extension' && event.state === 'offline')
    if (dropped.length >= env.MONITOR_MASS_DROP_THRESHOLD) {
        const tenantCount = new Set(dropped.map((event) => event.tenantId)).size
        lines.push(
            `🟠 ${dropped.length} extensions went offline at the same time (${tenantCount} company(ies)). Check network and Kamailio.`,
        )
    }
    for (const line of lines) await sendAlert(line)
}

export const pruneEvents = async () => {
    const cutoff = new Date(Date.now() - env.MONITOR_EVENTS_RETENTION_DAYS * 86_400_000)
    await db.delete(monitorEvents).where(lt(monitorEvents.at, cutoff))
}

export const getOverview = async () => {
    const now = new Date()
    const windowStart = new Date(now.getTime() - WINDOW_HOURS * 3_600_000)
    const [trunkRows, states, totals, changeRows] = await Promise.all([
        db
            .select({ id: trunks.id, name: trunks.name, host: trunks.host, port: trunks.port })
            .from(trunks)
            .where(eq(trunks.status, 'active'))
            .orderBy(trunks.name),
        db.select().from(monitorState).where(eq(monitorState.entityType, 'trunk')),
        db
            .select({ state: monitorState.state, total: count() })
            .from(monitorState)
            .where(eq(monitorState.entityType, 'extension'))
            .groupBy(monitorState.state),
        db
            .select()
            .from(monitorEvents)
            .where(and(eq(monitorEvents.entityType, 'trunk'), gte(monitorEvents.at, windowStart)))
            .orderBy(monitorEvents.at),
    ])
    const trunkIds = trunkRows.map((trunk) => trunk.id)
    // índice cdrs_trunk_started_idx cobre (tronco, início): uma consulta para todos os troncos
    const failed =
        trunkIds.length === 0
            ? []
            : await db
                  .select({ trunkId: cdrs.trunkId, total: count() })
                  .from(cdrs)
                  .where(
                      and(
                          inArray(cdrs.trunkId, trunkIds),
                          gte(cdrs.startedAt, windowStart),
                          eq(cdrs.direction, 'outbound'),
                          isNull(cdrs.answeredAt),
                      ),
                  )
                  .groupBy(cdrs.trunkId)
    const failedOf = new Map(failed.map((row) => [row.trunkId, row.total]))
    const stateOf = new Map(states.map((row) => [row.entityId, row]))
    const changesOf = new Map<string, typeof changeRows>()
    for (const row of changeRows) changesOf.set(row.entityId, [...(changesOf.get(row.entityId) ?? []), row])
    const online = totals.find((row) => row.state === 'online')?.total ?? 0
    const offline = totals.find((row) => row.state === 'offline')?.total ?? 0
    const lastCheck = await db.select({ at: sql<Date | null>`max(${monitorState.checkedAt})` }).from(monitorState)
    return {
        trunks: trunkRows.map((trunk) => {
            const row = stateOf.get(trunk.id)
            const changes = (changesOf.get(trunk.id) ?? []).map((change) => ({
                at: change.at,
                state: change.state as 'up' | 'down',
                previousSeconds: change.previousSeconds,
            }))
            const current = row?.state as 'up' | 'down' | undefined
            const uptime =
                row && current
                    ? buildUptime({ changes, current, since: row.since, now })
                    : { percent: null, blocks: [] as ('up' | 'down' | 'unknown')[] }
            return {
                ...trunk,
                state: current ?? null,
                since: iso(row?.since ?? null),
                checkedAt: iso(row?.checkedAt ?? null),
                detail: current === 'down' ? (row?.detail ?? null) : null,
                uptime,
                failedCalls24h: failedOf.get(trunk.id) ?? 0,
                recentChanges: changes
                    .slice(-5)
                    .reverse()
                    .map((change) => ({
                        at: change.at.toISOString(),
                        state: change.state,
                        previousSeconds: change.previousSeconds,
                    })),
            }
        }),
        extensions: { online, offline, total: online + offline },
        lastCheckAt: iso(lastCheck[0]?.at ? new Date(lastCheck[0].at) : null),
    }
}

// Ramais por empresa: quantos online e offline em cada uma, as com problema primeiro. Os ramais de uma empresa vêm de
// listExtensions (com tenantId), só quando a equipe abre o grupo.
export const listTenantGroups = async (query: ListTenantGroupsQuery) => {
    const conditions: SQL[] = [eq(monitorState.entityType, 'extension')]
    if (query.search) {
        const pattern = `%${query.search.replace(/[\\%_]/g, '\\$&')}%`
        conditions.push(ilike(tenants.name, pattern))
    }
    const groups = () => {
        const base = db
            .select({
                tenantId: tenants.id,
                tenantName: tenants.name,
                online: sql<number>`count(*) filter (where ${monitorState.state} = 'online')`.mapWith(Number),
                offline: sql<number>`count(*) filter (where ${monitorState.state} = 'offline')`.mapWith(Number),
                total: sql<number>`count(*)`.mapWith(Number),
            })
            .from(monitorState)
            .innerJoin(sipAccounts, eq(sipAccounts.id, monitorState.entityId))
            .innerJoin(tenants, eq(tenants.id, sipAccounts.tenantId))
            .where(and(...conditions))
            .groupBy(tenants.id, tenants.name)
        return query.problems === 'true'
            ? base.having(sql`count(*) filter (where ${monitorState.state} = 'offline') > 0`)
            : base
    }
    const window = pageWindow(query)
    return paginate(
        groups()
            .orderBy(sql`count(*) filter (where ${monitorState.state} = 'offline') desc`, tenants.name)
            .limit(window.take)
            .offset(window.skip),
        db.select({ total: count() }).from(groups().as('groups')),
        window,
    )
}

export const listExtensions = async (query: ListExtensionsQuery) => {
    const conditions: SQL[] = [eq(monitorState.entityType, 'extension')]
    if (query.state) conditions.push(eq(monitorState.state, query.state))
    if (query.tenantId) conditions.push(eq(sipAccounts.tenantId, query.tenantId))
    if (query.search) {
        const pattern = `%${query.search.replace(/[\\%_]/g, '\\$&')}%`
        conditions.push(or(ilike(sipAccounts.username, pattern), ilike(tenants.name, pattern)) as SQL)
    }
    const where = and(...conditions)
    const window = pageWindow(query)
    const base = () =>
        db
            .select({
                sipAccountId: sipAccounts.id,
                username: sipAccounts.username,
                domain: tenants.sipDomain,
                tenantId: tenants.id,
                tenantName: tenants.name,
                state: monitorState.state,
                since: monitorState.since,
                detail: monitorState.detail,
            })
            .from(monitorState)
            .innerJoin(sipAccounts, eq(sipAccounts.id, monitorState.entityId))
            .innerJoin(tenants, eq(tenants.id, sipAccounts.tenantId))
            .where(where)
    const page = await paginate(
        base()
            // offline primeiro: é o que a equipe precisa ver
            .orderBy(sql`${monitorState.state} = 'offline' desc`, tenants.name, sipAccounts.username)
            .limit(window.take)
            .offset(window.skip),
        db
            .select({ total: count() })
            .from(monitorState)
            .innerJoin(sipAccounts, eq(sipAccounts.id, monitorState.entityId))
            .innerJoin(tenants, eq(tenants.id, sipAccounts.tenantId))
            .where(where),
        window,
    )
    return {
        ...page,
        records: page.records.map((row) => ({
            sipAccountId: row.sipAccountId,
            username: row.username,
            sipUri: `${row.username}@${row.domain}`,
            tenantId: row.tenantId,
            tenantName: row.tenantName,
            state: row.state as 'online' | 'offline',
            since: row.since.toISOString(),
            ...parseExtensionDetail(row.detail),
        })),
    }
}

export const listEvents = async (query: ListEventsQuery) => {
    const where = query.entityType ? eq(monitorEvents.entityType, query.entityType) : undefined
    const window = pageWindow(query)
    const page = await paginate(
        db
            .select()
            .from(monitorEvents)
            .where(where)
            .orderBy(desc(monitorEvents.at), desc(monitorEvents.id))
            .limit(window.take)
            .offset(window.skip),
        db.select({ total: count() }).from(monitorEvents).where(where),
        window,
    )
    return {
        ...page,
        records: page.records.map((row) => ({ ...row, at: row.at.toISOString() })),
    }
}

// Texto no formato Prometheus (exposition 0.0.4): estado dos troncos, ramais e canais ativos agora.
export const renderPrometheus = async () => {
    const overview = await getOverview()
    const lines = [
        '# HELP hermes_trunk_up 1 se a operadora responde ao OPTIONS, 0 se caiu.',
        '# TYPE hermes_trunk_up gauge',
        ...overview.trunks
            .filter((trunk) => trunk.state)
            .map(
                (trunk) =>
                    `hermes_trunk_up{trunk="${trunk.name.replace(/["\\\n]/g, '')}"} ${trunk.state === 'up' ? 1 : 0}`,
            ),
        '# HELP hermes_extensions Contas SIP com senha por situação de registro.',
        '# TYPE hermes_extensions gauge',
        `hermes_extensions{state="online"} ${overview.extensions.online}`,
        `hermes_extensions{state="offline"} ${overview.extensions.offline}`,
    ]
    let channels: number | null = null
    let kamailioUp = 1
    try {
        const stats = (await callRpc('dlg.stats_active')) as { all?: unknown } | null
        channels = Number(stats?.all) || 0
    } catch (error) {
        kamailioUp = 0
        logger.warn({ event: 'monitoring.prometheus_rpc_failed', err: error })
    }
    lines.push(
        '# HELP hermes_kamailio_up 1 se o RPC do Kamailio responde.',
        '# TYPE hermes_kamailio_up gauge',
        `hermes_kamailio_up ${kamailioUp}`,
    )
    if (channels !== null) {
        lines.push(
            '# HELP hermes_active_channels Chamadas ativas agora.',
            '# TYPE hermes_active_channels gauge',
            `hermes_active_channels ${channels}`,
        )
    }
    // CDR esperando gravação: cresce se o worker está fora ou o Postgres não responde
    const cdrQueue = await getQueueInfo(CDR_QUEUE)
    if (cdrQueue) {
        lines.push(
            '# HELP hermes_cdr_queue_messages CDRs na fila esperando o worker gravar.',
            '# TYPE hermes_cdr_queue_messages gauge',
            `hermes_cdr_queue_messages ${cdrQueue.messages}`,
            '# HELP hermes_cdr_queue_consumers Consumidores da fila de CDR (0 = worker fora).',
            '# TYPE hermes_cdr_queue_consumers gauge',
            `hermes_cdr_queue_consumers ${cdrQueue.consumers}`,
        )
    }
    return `${lines.join('\n')}\n`
}

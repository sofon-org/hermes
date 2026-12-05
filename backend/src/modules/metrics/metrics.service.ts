// Métricas para o painel: canais ativos agora (RPC do Kamailio, dialog profiles) e resumo do período (agregado do CDR).
import { and, count, desc, eq, gte, isNotNull, lt, type SQL, sql } from 'drizzle-orm'
import { cacheGetSafe, cacheSetSafe } from '../../cache/cache'
import { db } from '../../db/client'
import { cdrs } from '../../db/external/cdrs'
import { trunks } from '../../db/schema'
import { type Actor, assertTenantAccess, isSuperAdmin } from '../../lib/domain/roles'
import { AppError } from '../../lib/errors'
import { callRpc } from '../kamailio/kamailio.rpc'
import type { ChannelsQuery, SummaryQuery } from './schemas/metrics.schema'

// Membro de tenant sempre vê o próprio; super_admin escolhe (ou vê o sistema todo).
const scopeTenant = (actor: Actor, tenantId: string | undefined) => {
    if (isSuperAdmin(actor)) return tenantId ?? null
    if (tenantId) assertTenantAccess(actor, tenantId)
    if (!actor.tenantId) throw new AppError('Tenant não encontrado', 404)
    return actor.tenantId
}

const asNumber = (value: unknown) => (typeof value === 'number' ? value : Number(value) || 0)

export const getChannels = async (actor: Actor, query: ChannelsQuery) => {
    const tenantId = scopeTenant(actor, query.tenantId)
    if (!tenantId) {
        const stats = (await callRpc('dlg.stats_active')) as { all?: unknown } | null
        return { tenantId: null, inbound: null, outbound: null, total: asNumber(stats?.all) }
    }
    const [inbound, outbound] = await Promise.all([
        callRpc('dlg.profile_get_size', ['tin', tenantId]),
        callRpc('dlg.profile_get_size', ['tout', tenantId]),
    ])
    return {
        tenantId,
        inbound: asNumber(inbound),
        outbound: asNumber(outbound),
        total: asNumber(inbound) + asNumber(outbound),
    }
}

// Colunas agregadas comuns: tentativas, atendidas, ASR, ACD e minutos.
const totalsColumns = {
    attempts: count(),
    answered: sql<number>`count(${cdrs.answeredAt})::int`,
    totalSeconds: sql<number>`coalesce(sum(${cdrs.duration}), 0)::int`,
}

type TotalsRow = { attempts: number; answered: number; totalSeconds: number }

const toTotals = ({ attempts, answered, totalSeconds }: TotalsRow) => ({
    attempts,
    answered,
    asr: attempts ? Math.round((answered / attempts) * 1000) / 1000 : 0,
    acdSeconds: answered ? Math.round(totalSeconds / answered) : 0,
    minutes: Math.round((totalSeconds / 60) * 10) / 10,
})

// O resumo agrega o período inteiro do CDR (4 consultas): com milhões de linhas cada abertura do painel custa centenas de ms
// de banco, e cada painel aberto repete isso a cada minuto. O resultado fica 30 s no Redis, compartilhado entre todos os
// painéis, e o início e o fim do período são arredondados para a mesma janela (senão cada requisição teria chave própria).
const SUMMARY_TTL_SECONDS = 30
const SUMMARY_BUCKET_MS = SUMMARY_TTL_SECONDS * 1000
const bucket = (date: Date) => Math.floor(date.getTime() / SUMMARY_BUCKET_MS)

type Summary = Awaited<ReturnType<typeof computeSummary>>
// Várias requisições iguais ao mesmo tempo no mesmo processo esperam uma só consulta (evita corrida na hora que o cache vence).
const inflight = new Map<string, Promise<Summary>>()

export const getSummary = async (actor: Actor, query: SummaryQuery) => {
    const tenantId = scopeTenant(actor, query.tenantId)
    const key = `hermes:metrics:summary:${tenantId ?? 'all'}:${bucket(query.from)}:${bucket(query.to)}`
    const cached = await cacheGetSafe<Summary>(key)
    if (cached) return cached
    const running = inflight.get(key)
    if (running) return running
    const promise = computeSummary(tenantId, query.from, query.to)
        .then(async (summary) => {
            await cacheSetSafe(key, summary, SUMMARY_TTL_SECONDS)
            return summary
        })
        .finally(() => inflight.delete(key))
    inflight.set(key, promise)
    return promise
}

const computeSummary = async (tenantId: string | null, from: Date, to: Date) => {
    const conditions: SQL[] = [gte(cdrs.startedAt, from), lt(cdrs.startedAt, to)]
    if (tenantId) conditions.push(eq(cdrs.tenantId, tenantId))
    const where = and(...conditions)

    const [totals, byDirection, byTrunk, bySipCode] = await Promise.all([
        db.select(totalsColumns).from(cdrs).where(where),
        db
            .select({ direction: cdrs.direction, ...totalsColumns })
            .from(cdrs)
            .where(where)
            .groupBy(cdrs.direction),
        db
            .select({ trunkId: cdrs.trunkId, trunkName: trunks.name, ...totalsColumns })
            .from(cdrs)
            .leftJoin(trunks, eq(trunks.id, cdrs.trunkId))
            .where(and(where, isNotNull(cdrs.trunkId)))
            .groupBy(cdrs.trunkId, trunks.name),
        db
            .select({ sipCode: cdrs.sipCode, q850Cause: cdrs.q850Cause, calls: count() })
            .from(cdrs)
            .where(where)
            .groupBy(cdrs.sipCode, cdrs.q850Cause)
            .orderBy(desc(count())),
    ])

    return {
        totals: toTotals(totals[0] ?? { attempts: 0, answered: 0, totalSeconds: 0 }),
        byDirection: byDirection.map((row) => ({ direction: row.direction, ...toTotals(row) })),
        byTrunk: byTrunk.map((row) => ({ trunkId: row.trunkId ?? '', trunkName: row.trunkName, ...toTotals(row) })),
        bySipCode,
    }
}

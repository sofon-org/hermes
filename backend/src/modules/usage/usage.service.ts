// Consumo diário de minutos de saída (ADR-0026). O contador vive na htable `usage` do Kamailio (chaves
// `t<tenant>::<dia>` e `a<conta>::<dia>`, em segundos); aqui só lemos e, na liberação, zeramos pelo RPC.
import { and, eq, sql } from 'drizzle-orm'
import { db } from '../../db/client'
import { sipAccounts } from '../../db/schema'
import { AppError } from '../../lib/errors'
import { callRpc } from '../kamailio/kamailio.rpc'
import { parseHtable } from '../monitoring/monitoring.infra.parse'
import { requireTenant } from '../tenants/tenants.service'

// índice do dia local (mesma conta do Kamailio e da view kam_ht_usage) e a data para exibir
const localDay = async (timezone: string) => {
    const [row] = await db.execute<{ idx: string; label: string }>(sql`
        SELECT ((extract(epoch FROM now())::bigint
                + extract(epoch FROM (now() AT TIME ZONE ${timezone}) - (now() AT TIME ZONE 'UTC'))::bigint) / 86400)::text AS idx,
               to_char(now() AT TIME ZONE ${timezone}, 'YYYY-MM-DD') AS label`)
    return { idx: row?.idx ?? '0', label: row?.label ?? '' }
}

const readUsage = async () =>
    new Map(parseHtable(await callRpc('htable.dump', ['usage'])).map((r) => [r.key, Number(r.value) || 0]))

export const getTenantUsage = async (tenantId: string) => {
    const tenant = await requireTenant(tenantId)
    const day = await localDay(tenant.timezone)
    const [usage, accounts] = await Promise.all([
        readUsage(),
        db.select().from(sipAccounts).where(eq(sipAccounts.tenantId, tenantId)).orderBy(sipAccounts.username),
    ])
    return {
        day: day.label,
        tenant: { usedSeconds: usage.get(`t${tenantId}::${day.idx}`) ?? 0, capMinutes: tenant.maxDailyMinutes },
        accounts: accounts.map((a) => ({
            sipAccountId: a.id,
            username: a.username,
            usedSeconds: usage.get(`a${a.id}::${day.idx}`) ?? 0,
            capMinutes: a.maxDailyMinutes ?? tenant.maxDailyMinutes,
        })),
    }
}

// Libera o teto de hoje: zera o consumo do dia. Conta: zera a conta e tira o consumo dela do tenant.
export const releaseUsage = async (tenantId: string, sipAccountId?: string) => {
    const tenant = await requireTenant(tenantId)
    const day = await localDay(tenant.timezone)
    const usage = await readUsage()
    const tenantKey = `t${tenantId}::${day.idx}`
    if (sipAccountId) {
        const [account] = await db
            .select({ id: sipAccounts.id })
            .from(sipAccounts)
            .where(and(eq(sipAccounts.id, sipAccountId), eq(sipAccounts.tenantId, tenantId)))
        if (!account) throw new AppError('sip_account.not_found', 404)
        const accountKey = `a${sipAccountId}::${day.idx}`
        const used = usage.get(accountKey) ?? 0
        await callRpc('htable.seti', ['usage', accountKey, 0])
        await callRpc('htable.seti', ['usage', tenantKey, Math.max(0, (usage.get(tenantKey) ?? 0) - used)])
        return
    }
    const accounts = await db.select({ id: sipAccounts.id }).from(sipAccounts).where(eq(sipAccounts.tenantId, tenantId))
    await callRpc('htable.seti', ['usage', tenantKey, 0])
    for (const { id } of accounts) await callRpc('htable.seti', ['usage', `a${id}::${day.idx}`, 0])
}

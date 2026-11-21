// Sincronização do status dos tenants com o contrato no IXC (fase 7). Roda no worker a cada IXC_SYNC_SECONDS e sob demanda
// (POST /ixc/sync). Trava no Redis: com mais de um worker, uma rodada por vez. Bloqueio barra só chamadas novas.
import { and, eq, inArray, isNotNull } from 'drizzle-orm'
import { redis } from '../../cache/redis-client'
import { db } from '../../db/client'
import { tenants } from '../../db/schema'
import { env } from '../../lib/env'
import { createScopedLogger } from '../../lib/logging/logger'
import { requestReload } from '../kamailio/kamailio.publisher'
import { fetchContract, ixcConfigured } from './ixc.client'
import { type Change, decideChange, exceedsBlockRatio, type IxcContract } from './ixc.status'

const log = createScopedLogger('ixc-sync')
const LOCK_KEY = 'ixc:sync:lock'
const CONCURRENCY = 5

export type SyncResult = {
    checked: number
    unreadable: number
    blocked: string[]
    unblocked: string[]
    aborted: boolean
}

// Lê os contratos com no máximo CONCURRENCY chamadas ao IXC ao mesmo tempo.
const fetchAll = async (contractIds: number[]) => {
    const contracts = new Map<number, IxcContract | null>()
    for (let index = 0; index < contractIds.length; index += CONCURRENCY) {
        const slice = contractIds.slice(index, index + CONCURRENCY)
        const results = await Promise.all(slice.map((id) => fetchContract(id)))
        for (const [position, id] of slice.entries()) contracts.set(id, results[position] ?? null)
    }
    return contracts
}

const apply = async (changes: Change[]) => {
    const toBlock = changes.filter((change) => change.to === 'blocked').map((change) => change.id)
    const toUnblock = changes.filter((change) => change.to === 'active').map((change) => change.id)
    await db.transaction(async (tx) => {
        // as condições repetem o estado lido: se alguém mexeu pelo painel no meio da rodada, a decisão dele vale
        if (toBlock.length) {
            await tx
                .update(tenants)
                .set({ status: 'blocked', blockedBy: 'ixc' })
                .where(and(inArray(tenants.id, toBlock), eq(tenants.status, 'active')))
        }
        if (toUnblock.length) {
            await tx
                .update(tenants)
                .set({ status: 'active', blockedBy: null })
                .where(and(inArray(tenants.id, toUnblock), eq(tenants.blockedBy, 'ixc')))
        }
    })
    return { toBlock, toUnblock }
}

export const syncTenants = async (): Promise<SyncResult | null> => {
    if (!ixcConfigured()) return null
    const locked = await redis.set(LOCK_KEY, '1', { NX: true, EX: Math.max(60, env.IXC_SYNC_SECONDS) })
    if (!locked) return null
    try {
        const rows = await db
            .select({
                id: tenants.id,
                status: tenants.status,
                blockedBy: tenants.blockedBy,
                contractId: tenants.ixcContractId,
            })
            .from(tenants)
            .where(isNotNull(tenants.ixcContractId))
        const contracts = await fetchAll(rows.map((row) => row.contractId).filter((id): id is number => id !== null))

        const changes = rows.flatMap((row) => {
            const change = decideChange(row, row.contractId === null ? null : (contracts.get(row.contractId) ?? null))
            return change ? [change] : []
        })
        const unreadable = rows.filter((row) => row.contractId !== null && !contracts.get(row.contractId)).length
        const result: SyncResult = { checked: rows.length, unreadable, blocked: [], unblocked: [], aborted: false }

        if (exceedsBlockRatio(changes, rows.length, env.IXC_MAX_BLOCK_RATIO)) {
            log.error({
                event: 'ixc.sync_aborted',
                checked: rows.length,
                wouldBlock: changes.filter((c) => c.to === 'blocked').length,
            })
            return { ...result, aborted: true }
        }
        if (changes.length) {
            const { toBlock, toUnblock } = await apply(changes)
            result.blocked = toBlock
            result.unblocked = toUnblock
            await requestReload('htable')
        }
        log.info({ event: 'ixc.synced', ...result, blocked: result.blocked.length, unblocked: result.unblocked.length })
        return result
    } finally {
        await redis.del(LOCK_KEY)
    }
}

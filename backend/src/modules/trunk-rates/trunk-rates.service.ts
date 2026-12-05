// Regras de tarifas do tronco. Toda escrita recarrega o drouting: a view kam_dr_rules lê as tarifas para ordenar os
// grupos `lowest_cost`. O import roda numa transação só (ou entra tudo o que é válido, ou nada).
import { and, asc, count, eq, inArray, like, sql } from 'drizzle-orm'
import { db } from '../../db/client'
import { trunkRates } from '../../db/schema'
import { AppError, rethrowUniqueConflict } from '../../lib/errors'
import { pageWindow, paginate } from '../../lib/pagination'
import { requireReturned } from '../../lib/rows'
import { requestReload } from '../kamailio/kamailio.publisher'
import { requireTrunk } from '../trunks/trunks.service'
import type {
    CreateTrunkRateInput,
    ImportTrunkRatesInput,
    ListTrunkRatesQuery,
    UpdateTrunkRateInput,
} from './schemas/trunk-rate.schema'
import { validateImportRows } from './trunk-rates.import'

type RateRow = typeof trunkRates.$inferSelect

const NOT_FOUND = 'Tarifa não encontrada'
const PREFIX_CONFLICT = 'Esse tronco já tem tarifa para esse prefixo'
const CHUNK = 1000

// valor que o INSERT tentou gravar, no ON CONFLICT DO UPDATE
const excluded = (column: string) => sql.raw(`excluded."${column}"`)

const toPublic = (row: RateRow) => ({
    id: row.id,
    trunkId: row.trunkId,
    prefix: row.prefix,
    costPerMinute: Number(row.costPerMinute),
    connectionFee: Number(row.connectionFee),
    minSeconds: row.minSeconds,
    incrementSeconds: row.incrementSeconds,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
})

const requireRate = async (trunkId: string, id: string) => {
    const [row] = await db
        .select()
        .from(trunkRates)
        .where(and(eq(trunkRates.id, id), eq(trunkRates.trunkId, trunkId)))
        .limit(1)
    if (!row) throw new AppError(NOT_FOUND, 404)
    return row
}

const chunks = <T>(items: T[]) => {
    const out: T[][] = []
    for (let i = 0; i < items.length; i += CHUNK) out.push(items.slice(i, i + CHUNK))
    return out
}

export const listTrunkRates = async (trunkId: string, query: ListTrunkRatesQuery) => {
    await requireTrunk(trunkId)
    const where = and(
        eq(trunkRates.trunkId, trunkId),
        query.search ? like(trunkRates.prefix, `${query.search}%`) : undefined,
    )
    const window = pageWindow(query)
    const page = await paginate(
        db
            .select()
            .from(trunkRates)
            .where(where)
            .orderBy(asc(trunkRates.prefix))
            .limit(window.take)
            .offset(window.skip),
        db.select({ total: count() }).from(trunkRates).where(where),
        window,
    )
    return { ...page, records: page.records.map(toPublic) }
}

export const createTrunkRate = async (trunkId: string, input: CreateTrunkRateInput) => {
    await requireTrunk(trunkId)
    try {
        const row = requireReturned(
            await db
                .insert(trunkRates)
                .values({
                    ...input,
                    trunkId,
                    costPerMinute: input.costPerMinute.toFixed(6),
                    connectionFee: input.connectionFee.toFixed(6),
                })
                .returning(),
        )
        await requestReload('drouting')
        return toPublic(row)
    } catch (error) {
        rethrowUniqueConflict(error, PREFIX_CONFLICT)
    }
}

export const updateTrunkRate = async (trunkId: string, id: string, input: UpdateTrunkRateInput) => {
    await requireRate(trunkId, id)
    const { costPerMinute, connectionFee, ...rest } = input
    try {
        const row = requireReturned(
            await db
                .update(trunkRates)
                .set({
                    ...rest,
                    ...(costPerMinute === undefined ? {} : { costPerMinute: costPerMinute.toFixed(6) }),
                    ...(connectionFee === undefined ? {} : { connectionFee: connectionFee.toFixed(6) }),
                })
                .where(eq(trunkRates.id, id))
                .returning(),
        )
        await requestReload('drouting')
        return toPublic(row)
    } catch (error) {
        rethrowUniqueConflict(error, PREFIX_CONFLICT)
    }
}

export const deleteTrunkRate = async (trunkId: string, id: string) => {
    await requireRate(trunkId, id)
    await db.delete(trunkRates).where(eq(trunkRates.id, id))
    await requestReload('drouting')
}

export const importTrunkRates = async (trunkId: string, { rows, mode }: ImportTrunkRatesInput) => {
    await requireTrunk(trunkId)
    const { valid, rejected } = validateImportRows(rows)
    // replace sem nenhuma linha válida apagaria a tabela inteira por causa de um arquivo errado
    if (mode === 'replace' && valid.length === 0)
        throw new AppError('Nenhuma linha válida no arquivo: nada foi alterado', 400)

    const result = await db.transaction(async (tx) => {
        const existing = new Set(
            (
                await tx.select({ prefix: trunkRates.prefix }).from(trunkRates).where(eq(trunkRates.trunkId, trunkId))
            ).map((row) => row.prefix),
        )
        const incoming = new Set(valid.map((rate) => rate.prefix))
        const updated = valid.filter((rate) => existing.has(rate.prefix)).length

        for (const batch of chunks(valid)) {
            await tx
                .insert(trunkRates)
                .values(
                    batch.map((rate) => ({
                        ...rate,
                        trunkId,
                        costPerMinute: rate.costPerMinute.toFixed(6),
                        connectionFee: rate.connectionFee.toFixed(6),
                    })),
                )
                .onConflictDoUpdate({
                    target: [trunkRates.trunkId, trunkRates.prefix],
                    set: {
                        costPerMinute: excluded('cost_per_minute'),
                        connectionFee: excluded('connection_fee'),
                        minSeconds: excluded('min_seconds'),
                        incrementSeconds: excluded('increment_seconds'),
                        updatedAt: new Date(),
                    },
                })
        }

        let removed = 0
        if (mode === 'replace') {
            const stale = [...existing].filter((prefix) => !incoming.has(prefix))
            for (const batch of chunks(stale))
                await tx
                    .delete(trunkRates)
                    .where(and(eq(trunkRates.trunkId, trunkId), inArray(trunkRates.prefix, batch)))
            removed = stale.length
        }
        return { created: valid.length - updated, updated, removed }
    })

    if (valid.length > 0 || result.removed > 0) await requestReload('drouting')
    return { ...result, rejected }
}

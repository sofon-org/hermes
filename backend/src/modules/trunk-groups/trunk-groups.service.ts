// Regras de grupos de tronco: troncos em ordem de failover, a lista é substituída inteira numa transação.
// Grupo usado por rota não apaga (409).
import { asc, count, eq, ilike, inArray } from 'drizzle-orm'
import { db } from '../../db/client'
import { trunkGroupMembers, trunkGroups, trunks } from '../../db/schema'
import { AppError, isReferencedRowError, rethrowUniqueConflict } from '../../lib/errors'
import { pageWindow, paginate } from '../../lib/pagination'
import { requireReturned } from '../../lib/rows'
import { escapeLike } from '../../lib/sql'
import { requestReload } from '../kamailio/kamailio.publisher'
import type { CreateTrunkGroupInput, ListTrunkGroupsQuery, UpdateTrunkGroupInput } from './schemas/trunk-group.schema'

type GroupRow = typeof trunkGroups.$inferSelect
type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0]

const NOT_FOUND = 'Grupo de tronco não encontrado'
const NAME_CONFLICT = 'Já existe um grupo de tronco com esse nome'

// Membros de vários grupos numa consulta só, já na ordem de tentativa.
const loadMembers = async (groupIds: string[]) => {
    if (groupIds.length === 0) return new Map<string, { id: string; name: string; position: number }[]>()
    const rows = await db
        .select({
            groupId: trunkGroupMembers.trunkGroupId,
            id: trunks.id,
            name: trunks.name,
            position: trunkGroupMembers.position,
        })
        .from(trunkGroupMembers)
        .innerJoin(trunks, eq(trunks.id, trunkGroupMembers.trunkId))
        .where(inArray(trunkGroupMembers.trunkGroupId, groupIds))
        .orderBy(asc(trunkGroupMembers.position))
    const byGroup = new Map<string, { id: string; name: string; position: number }[]>()
    for (const { groupId, ...member } of rows) byGroup.set(groupId, [...(byGroup.get(groupId) ?? []), member])
    return byGroup
}

const toPublic = (row: GroupRow, members: { id: string; name: string; position: number }[]) => ({
    id: row.id,
    name: row.name,
    ordering: row.ordering,
    trunks: members,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
})

const requireGroup = async (id: string) => {
    const [row] = await db.select().from(trunkGroups).where(eq(trunkGroups.id, id)).limit(1)
    if (!row) throw new AppError(NOT_FOUND, 404)
    return row
}

const replaceMembers = async (tx: Tx, groupId: string, trunkIds: string[]) => {
    const found = await tx.select({ id: trunks.id }).from(trunks).where(inArray(trunks.id, trunkIds))
    if (found.length !== trunkIds.length) throw new AppError('Tronco não encontrado', 404)
    await tx.delete(trunkGroupMembers).where(eq(trunkGroupMembers.trunkGroupId, groupId))
    await tx
        .insert(trunkGroupMembers)
        .values(trunkIds.map((trunkId, position) => ({ trunkGroupId: groupId, trunkId, position })))
}

const getPublic = async (row: GroupRow) => toPublic(row, (await loadMembers([row.id])).get(row.id) ?? [])

export const listTrunkGroups = async (query: ListTrunkGroupsQuery) => {
    const where = query.search ? ilike(trunkGroups.name, `%${escapeLike(query.search)}%`) : undefined
    const window = pageWindow(query)
    const page = await paginate(
        db
            .select()
            .from(trunkGroups)
            .where(where)
            .orderBy(asc(trunkGroups.name))
            .limit(window.take)
            .offset(window.skip),
        db.select({ total: count() }).from(trunkGroups).where(where),
        window,
    )
    const members = await loadMembers(page.records.map((row) => row.id))
    return { ...page, records: page.records.map((row) => toPublic(row, members.get(row.id) ?? [])) }
}

export const getTrunkGroup = async (id: string) => getPublic(await requireGroup(id))

export const createTrunkGroup = async ({ name, trunkIds, ordering }: CreateTrunkGroupInput) => {
    try {
        const row = await db.transaction(async (tx) => {
            const created = requireReturned(await tx.insert(trunkGroups).values({ name, ordering }).returning())
            await replaceMembers(tx, created.id, trunkIds)
            return created
        })
        await requestReload('drouting')
        return getPublic(row)
    } catch (error) {
        rethrowUniqueConflict(error, NAME_CONFLICT)
    }
}

export const updateTrunkGroup = async (id: string, { name, trunkIds, ordering }: UpdateTrunkGroupInput) => {
    await requireGroup(id)
    try {
        const row = await db.transaction(async (tx) => {
            const updated =
                name || ordering
                    ? requireReturned(
                          await tx
                              .update(trunkGroups)
                              .set({ name, ordering })
                              .where(eq(trunkGroups.id, id))
                              .returning(),
                      )
                    : requireReturned(await tx.select().from(trunkGroups).where(eq(trunkGroups.id, id)))
            if (trunkIds) await replaceMembers(tx, id, trunkIds)
            return updated
        })
        await requestReload('drouting')
        return getPublic(row)
    } catch (error) {
        rethrowUniqueConflict(error, NAME_CONFLICT)
    }
}

export const deleteTrunkGroup = async (id: string) => {
    await requireGroup(id)
    try {
        await db.delete(trunkGroups).where(eq(trunkGroups.id, id))
    } catch (error) {
        if (isReferencedRowError(error)) throw new AppError('Grupo usado por rota: troque a rota antes de apagar', 409)
        throw error
    }
    await requestReload('drouting')
}

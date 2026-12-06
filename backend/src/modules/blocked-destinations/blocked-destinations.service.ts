// Destinos bloqueados: lista global e curta (sem paginação). Vira regra do dialplan no Kamailio.
import { asc, eq } from 'drizzle-orm'
import { db } from '../../db/client'
import { blockedDestinations } from '../../db/schema'
import { AppError, rethrowUniqueConflict } from '../../lib/errors'
import { requireReturned } from '../../lib/rows'
import { requestReload } from '../kamailio/kamailio.publisher'
import type { CreateBlockedDestinationInput } from './schemas/blocked-destination.schema'

const toPublic = (row: typeof blockedDestinations.$inferSelect) => ({
    id: row.id,
    prefix: row.prefix,
    description: row.description,
    createdAt: row.createdAt.toISOString(),
})

export const listBlockedDestinations = async () =>
    (await db.select().from(blockedDestinations).orderBy(asc(blockedDestinations.prefix))).map(toPublic)

export const createBlockedDestination = async (input: CreateBlockedDestinationInput) => {
    try {
        const row = requireReturned(await db.insert(blockedDestinations).values(input).returning())
        await requestReload('dialplan')
        return toPublic(row)
    } catch (error) {
        rethrowUniqueConflict(error, 'blocked_destination.conflict')
    }
}

export const deleteBlockedDestination = async (id: string) => {
    const deleted = await db.delete(blockedDestinations).where(eq(blockedDestinations.id, id)).returning()
    if (deleted.length === 0) throw new AppError('blocked_destination.not_found', 404)
    await requestReload('dialplan')
}

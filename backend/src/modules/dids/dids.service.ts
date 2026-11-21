// Regras dos DIDs: número E.164 único no sistema, destino sempre do mesmo tenant.
// Só super_admin cadastra e troca (os números são do provedor); membros do tenant leem os próprios.
import { and, asc, count, eq, like, type SQL } from 'drizzle-orm'
import { db } from '../../db/client'
import { dids, sipAccounts } from '../../db/schema'
import { type Actor, isSuperAdmin } from '../../lib/domain/roles'
import { AppError, isReferencedRowError, rethrowUniqueConflict } from '../../lib/errors'
import { pageWindow, paginate } from '../../lib/pagination'
import { requireReturned } from '../../lib/rows'
import { escapeLike } from '../../lib/sql'
import { requestReload } from '../kamailio/kamailio.publisher'
import { requireTenant } from '../tenants/tenants.service'
import type { CreateDidInput, ListDidsQuery, UpdateDidInput } from './schemas/did.schema'

type DidRow = typeof dids.$inferSelect

const NOT_FOUND = 'DID não encontrado'

const toPublic = (row: DidRow) => ({
    id: row.id,
    number: row.number,
    tenantId: row.tenantId,
    destinationType: row.destinationType,
    destinationSipAccountId: row.destinationSipAccountId,
    destinationAddress: row.destinationAddress,
    destinationPort: row.destinationPort,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
})

const requireDid = async (actor: Actor, id: string) => {
    const [row] = await db.select().from(dids).where(eq(dids.id, id)).limit(1)
    if (!row || (!isSuperAdmin(actor) && row.tenantId !== actor.tenantId)) throw new AppError(NOT_FOUND, 404)
    return row
}

const assertDestinationAccount = async (tenantId: string, accountId: string | null | undefined) => {
    if (!accountId) return
    const [row] = await db
        .select({ id: sipAccounts.id })
        .from(sipAccounts)
        .where(and(eq(sipAccounts.id, accountId), eq(sipAccounts.tenantId, tenantId)))
    if (!row) throw new AppError('Conta SIP de destino não encontrada neste tenant', 404)
}

// Tipo sip_account zera o IP e vice-versa, para o banco nunca guardar os dois.
const normalizeDestination = <T extends Partial<CreateDidInput>>(input: T): T => {
    if (input.destinationType === 'sip_account') return { ...input, destinationAddress: null, destinationPort: null }
    if (input.destinationType === 'ip') return { ...input, destinationSipAccountId: null }
    return input
}

export const listDids = async (actor: Actor, query: ListDidsQuery) => {
    const filters: SQL[] = []
    if (!isSuperAdmin(actor)) filters.push(eq(dids.tenantId, actor.tenantId ?? ''))
    else if (query.tenantId) filters.push(eq(dids.tenantId, query.tenantId))
    if (query.search) filters.push(like(dids.number, `%${escapeLike(query.search.replace(/\D/g, ''))}%`))
    const where = filters.length ? and(...filters) : undefined
    const window = pageWindow(query)
    const page = await paginate(
        db.select().from(dids).where(where).orderBy(asc(dids.number)).limit(window.take).offset(window.skip),
        db.select({ total: count() }).from(dids).where(where),
        window,
    )
    return { ...page, records: page.records.map(toPublic) }
}

export const getDid = async (actor: Actor, id: string) => toPublic(await requireDid(actor, id))

export const createDid = async (input: CreateDidInput) => {
    await requireTenant(input.tenantId)
    await assertDestinationAccount(input.tenantId, input.destinationSipAccountId)
    try {
        const row = requireReturned(await db.insert(dids).values(normalizeDestination(input)).returning())
        await requestReload('htable')
        return toPublic(row)
    } catch (error) {
        rethrowUniqueConflict(error, 'DID já cadastrado')
    }
}

export const updateDid = async (actor: Actor, id: string, input: UpdateDidInput) => {
    const current = await requireDid(actor, id)
    await assertDestinationAccount(current.tenantId, input.destinationSipAccountId)
    const rows = await db.update(dids).set(normalizeDestination(input)).where(eq(dids.id, id)).returning()
    await requestReload('htable')
    return toPublic(requireReturned(rows))
}

export const deleteDid = async (actor: Actor, id: string) => {
    await requireDid(actor, id)
    try {
        await db.delete(dids).where(eq(dids.id, id))
    } catch (error) {
        if (isReferencedRowError(error)) throw new AppError('DID em uso', 409)
        throw error
    }
    // contas que usavam o DID como CallerID padrão ficam sem (FK set null)
    await requestReload('htable')
}

// Regras dos DIDs: número E.164 único no sistema, destino sempre do mesmo tenant. Sem tenant o DID está em estoque.
// Só super_admin cadastra e troca (os números são do provedor); membros do tenant leem os próprios.
import { and, asc, count, eq, isNotNull, isNull, like, type SQL } from 'drizzle-orm'
import { db } from '../../db/client'
import { dids, sipAccounts, userDids } from '../../db/schema'
import { noteFor } from '../../lib/domain/internal-note'
import { type Actor, isSuperAdmin } from '../../lib/domain/roles'
import { inList, loadScope } from '../../lib/domain/scope'
import { AppError, isReferencedRowError, rethrowUniqueConflict } from '../../lib/errors'
import { pageWindow, paginate } from '../../lib/pagination'
import { requireReturned } from '../../lib/rows'
import { escapeLike } from '../../lib/sql'
import { requestReload } from '../kamailio/kamailio.publisher'
import { requireTenant } from '../tenants/tenants.service'
import type { CreateDidInput, ListDidsQuery, UpdateDidInput } from './schemas/did.schema'

type DidRow = typeof dids.$inferSelect

const NOT_FOUND = 'DID não encontrado'

const toPublic = (row: DidRow, actor: Pick<Actor, 'role'>) => ({
    id: row.id,
    number: row.number,
    tenantId: row.tenantId,
    destinationType: row.destinationType,
    destinationSipAccountId: row.destinationSipAccountId,
    destinationAddress: row.destinationAddress,
    destinationPort: row.destinationPort,
    internalNote: noteFor(actor, row.internalNote),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
})

const requireDid = async (actor: Actor, id: string) => {
    const [row] = await db.select().from(dids).where(eq(dids.id, id)).limit(1)
    if (!row || (!isSuperAdmin(actor) && (row.tenantId === null || row.tenantId !== actor.tenantId)))
        throw new AppError(NOT_FOUND, 404)
    const scope = await loadScope(actor)
    if (scope && !scope.didIds.includes(row.id)) throw new AppError(NOT_FOUND, 404)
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
const normalizeDestination = <T extends Partial<CreateDidInput> | Partial<UpdateDidInput>>(input: T): T => {
    if (input.destinationType === 'sip_account') return { ...input, destinationAddress: null, destinationPort: null }
    if (input.destinationType === 'ip') return { ...input, destinationSipAccountId: null }
    return input
}

export const listDids = async (actor: Actor, query: ListDidsQuery) => {
    const filters: SQL[] = []
    if (!isSuperAdmin(actor)) filters.push(eq(dids.tenantId, actor.tenantId ?? ''))
    else if (query.tenantId) filters.push(eq(dids.tenantId, query.tenantId))
    if (isSuperAdmin(actor) && query.stock !== undefined)
        filters.push(query.stock ? isNull(dids.tenantId) : isNotNull(dids.tenantId))
    if (query.search) filters.push(like(dids.number, `%${escapeLike(query.search.replace(/\D/g, ''))}%`))
    const scope = await loadScope(actor)
    if (scope) filters.push(inList(dids.id, scope.didIds))
    const where = filters.length ? and(...filters) : undefined
    const window = pageWindow(query)
    const page = await paginate(
        db.select().from(dids).where(where).orderBy(asc(dids.number)).limit(window.take).offset(window.skip),
        db.select({ total: count() }).from(dids).where(where),
        window,
    )
    return { ...page, records: page.records.map((row) => toPublic(row, actor)) }
}

export const getDid = async (actor: Actor, id: string) => toPublic(await requireDid(actor, id), actor)

// escrever em DID é só da equipe (superAdminOnly na rota)
const STAFF = { role: 'super_admin' } as const

export const createDid = async (input: CreateDidInput) => {
    if (input.tenantId) {
        await requireTenant(input.tenantId)
        await assertDestinationAccount(input.tenantId, input.destinationSipAccountId)
    }
    try {
        const row = requireReturned(await db.insert(dids).values(normalizeDestination(input)).returning())
        await requestReload('htable')
        return toPublic(row, STAFF)
    } catch (error) {
        rethrowUniqueConflict(error, 'DID já cadastrado')
    }
}

// Devolve ao estoque: apaga tenant e destino. As contas que usavam o DID como CallerID padrão ficam sem, senão o
// Kamailio seguiria mandando como origem um número que deixou de ser do tenant.
const releaseToStock = async (id: string) => {
    const row = await db.transaction(async (tx) => {
        await tx.update(sipAccounts).set({ callerIdDidId: null }).where(eq(sipAccounts.callerIdDidId, id))
        // o DID sai do tenant: ninguém do tenant antigo pode continuar enxergando-o (o cascade só cobre DELETE)
        await tx.delete(userDids).where(eq(userDids.didId, id))
        return requireReturned(
            await tx
                .update(dids)
                .set({
                    tenantId: null,
                    destinationType: null,
                    destinationSipAccountId: null,
                    destinationAddress: null,
                    destinationPort: null,
                })
                .where(eq(dids.id, id))
                .returning(),
        )
    })
    await requestReload('htable')
    return toPublic(row, STAFF)
}

export const updateDid = async (actor: Actor, id: string, input: UpdateDidInput) => {
    const current = await requireDid(actor, id)
    const { tenantId, ...rest } = input
    if (tenantId === null) return current.tenantId === null ? toPublic(current, actor) : releaseToStock(id)
    if (tenantId) {
        if (current.tenantId)
            throw new AppError('DID já está num tenant: devolva ao estoque antes de atribuir a outro', 409)
        await requireTenant(tenantId)
        await assertDestinationAccount(tenantId, rest.destinationSipAccountId)
    } else {
        const { internalNote: _note, ...destinationFields } = rest
        // DID em estoque aceita só a observação; destino exige tenant
        if (!current.tenantId && Object.keys(destinationFields).length > 0)
            throw new AppError('DID em estoque não tem destino: atribua a um tenant', 409)
        if (current.tenantId) await assertDestinationAccount(current.tenantId, rest.destinationSipAccountId)
    }
    const rows = await db
        .update(dids)
        .set({ ...(tenantId ? { tenantId } : {}), ...normalizeDestination(rest) })
        .where(eq(dids.id, id))
        .returning()
    await requestReload('htable')
    return toPublic(requireReturned(rows), actor)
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

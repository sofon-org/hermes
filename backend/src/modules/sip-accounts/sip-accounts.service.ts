// Regras das contas SIP (sempre dentro de um tenant):
// - digest: senha gerada pela API (16 caracteres), só o HA1 = md5(usuário:domínio:senha) fica no banco;
// - sublimite de canais não passa do limite do tenant;
// - DID padrão de CallerID tem que ser do próprio tenant;
// - IP de autenticação pertence a uma conta só (unique no banco).
// Escrita recarrega o htable (credenciais, limites) e o permissions (IPs) no Kamailio.
import { and, asc, count, eq, ilike, inArray, type SQL } from 'drizzle-orm'
import { db } from '../../db/client'
import { dids, routePlans, sipAccountAddresses, sipAccounts, type tenants } from '../../db/schema'
import { assertCanWriteNote, noteFor } from '../../lib/domain/internal-note'
import { type Actor, assertTenantAccess, assertTenantManage, isSuperAdmin } from '../../lib/domain/roles'
import { inList, loadScope } from '../../lib/domain/scope'
import { computeHa1 } from '../../lib/domain/sip'
import { AppError, isReferencedRowError, rethrowUniqueConflict } from '../../lib/errors'
import { pageWindow, paginate } from '../../lib/pagination'
import { requireReturned } from '../../lib/rows'
import { generatePassword } from '../../lib/security/password'
import { escapeLike } from '../../lib/sql'
import { requestReload } from '../kamailio/kamailio.publisher'
import { requireTenant } from '../tenants/tenants.service'
import type { CreateSipAccountInput, ListSipAccountsQuery, UpdateSipAccountInput } from './schemas/sip-account.schema'

type AccountRow = typeof sipAccounts.$inferSelect
type TenantRow = typeof tenants.$inferSelect
type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0]

const NOT_FOUND = 'Conta SIP não encontrada'
const CONFLICT = 'Usuário SIP já existe neste tenant ou IP já usado por outra conta'

const toPublic = (
    row: AccountRow,
    tenant: Pick<TenantRow, 'sipDomain'>,
    addresses: string[],
    actor: Pick<Actor, 'role'>,
) => ({
    id: row.id,
    tenantId: row.tenantId,
    username: row.username,
    sipUri: `${row.username}@${tenant.sipDomain}`,
    authType: row.authType,
    status: row.status,
    areaCode: row.areaCode,
    maxInbound: row.maxInbound,
    maxOutbound: row.maxOutbound,
    callerIdDidId: row.callerIdDidId,
    allowExternalCallerId: row.allowExternalCallerId,
    routePlanId: row.routePlanId,
    addresses,
    internalNote: noteFor(actor, row.internalNote),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
})

const loadAddresses = async (accountIds: string[]) => {
    const byAccount = new Map<string, string[]>()
    if (accountIds.length === 0) return byAccount
    const rows = await db
        .select({ accountId: sipAccountAddresses.sipAccountId, address: sipAccountAddresses.address })
        .from(sipAccountAddresses)
        .where(inArray(sipAccountAddresses.sipAccountId, accountIds))
        .orderBy(asc(sipAccountAddresses.address))
    for (const { accountId, address } of rows) byAccount.set(accountId, [...(byAccount.get(accountId) ?? []), address])
    return byAccount
}

const requireAccount = async (tenantId: string, id: string) => {
    const [row] = await db
        .select()
        .from(sipAccounts)
        .where(and(eq(sipAccounts.id, id), eq(sipAccounts.tenantId, tenantId)))
        .limit(1)
    if (!row) throw new AppError(NOT_FOUND, 404)
    return row
}

// Plano de rotas próprio e CallerID externo mexem em custo e bina: só a equipe interna decide, o admin do tenant não.
const assertInternalFields = (
    actor: Actor,
    input: { routePlanId?: string | null; allowExternalCallerId?: boolean; internalNote?: string | null },
) => {
    assertCanWriteNote(actor, input)
    if (!isSuperAdmin(actor) && (input.routePlanId || input.allowExternalCallerId))
        throw new AppError('Sem permissão para definir plano de rotas ou CallerID externo', 403)
}

type Refs = Pick<UpdateSipAccountInput, 'maxInbound' | 'maxOutbound' | 'callerIdDidId' | 'routePlanId'>

const assertReferences = async (tenant: TenantRow, input: Refs) => {
    if ((input.maxInbound ?? 0) > tenant.maxInbound || (input.maxOutbound ?? 0) > tenant.maxOutbound) {
        throw new AppError('Sublimite de canais maior que o limite do tenant', 400)
    }
    if (input.callerIdDidId) {
        const [did] = await db
            .select({ id: dids.id })
            .from(dids)
            .where(and(eq(dids.id, input.callerIdDidId), eq(dids.tenantId, tenant.id)))
        if (!did) throw new AppError('DID padrão não encontrado neste tenant', 404)
    }
    if (input.routePlanId) {
        const [plan] = await db
            .select({ id: routePlans.id })
            .from(routePlans)
            .where(eq(routePlans.id, input.routePlanId))
        if (!plan) throw new AppError('Plano de rotas não encontrado', 404)
    }
}

const replaceAddresses = async (tx: Tx, accountId: string, addresses: string[]) => {
    await tx.delete(sipAccountAddresses).where(eq(sipAccountAddresses.sipAccountId, accountId))
    if (addresses.length) {
        await tx.insert(sipAccountAddresses).values(addresses.map((address) => ({ sipAccountId: accountId, address })))
    }
}

const withAddresses = async (row: AccountRow, tenant: TenantRow, actor: Actor) =>
    toPublic(row, tenant, (await loadAddresses([row.id])).get(row.id) ?? [], actor)

export const listSipAccounts = async (actor: Actor, tenantId: string, query: ListSipAccountsQuery) => {
    assertTenantAccess(actor, tenantId)
    const tenant = await requireTenant(tenantId)
    const filters: SQL[] = [eq(sipAccounts.tenantId, tenantId)]
    const scope = await loadScope(actor)
    if (scope) filters.push(inList(sipAccounts.id, scope.sipAccountIds))
    if (query.status) filters.push(eq(sipAccounts.status, query.status))
    if (query.search) filters.push(ilike(sipAccounts.username, `%${escapeLike(query.search)}%`))
    const where = and(...filters)
    const window = pageWindow(query)
    const page = await paginate(
        db
            .select()
            .from(sipAccounts)
            .where(where)
            .orderBy(asc(sipAccounts.username))
            .limit(window.take)
            .offset(window.skip),
        db.select({ total: count() }).from(sipAccounts).where(where),
        window,
    )
    const addresses = await loadAddresses(page.records.map((row) => row.id))
    return { ...page, records: page.records.map((row) => toPublic(row, tenant, addresses.get(row.id) ?? [], actor)) }
}

export const getSipAccount = async (actor: Actor, tenantId: string, id: string) => {
    assertTenantAccess(actor, tenantId)
    const tenant = await requireTenant(tenantId)
    const scope = await loadScope(actor)
    if (scope && !scope.sipAccountIds.includes(id)) throw new AppError(NOT_FOUND, 404)
    return withAddresses(await requireAccount(tenantId, id), tenant, actor)
}

export const createSipAccount = async (
    actor: Actor,
    tenantId: string,
    { addresses, ...input }: CreateSipAccountInput,
) => {
    assertTenantManage(actor, tenantId)
    assertInternalFields(actor, input)
    const tenant = await requireTenant(tenantId)
    await assertReferences(tenant, input)

    const generatedPassword = input.authType === 'digest' ? generatePassword() : null
    const ha1 = generatedPassword ? computeHa1(input.username, tenant.sipDomain, generatedPassword) : null
    try {
        const row = await db.transaction(async (tx) => {
            const created = requireReturned(
                await tx
                    .insert(sipAccounts)
                    .values({ ...input, tenantId, ha1 })
                    .returning(),
            )
            await replaceAddresses(tx, created.id, input.authType === 'ip' ? addresses : [])
            return created
        })
        await requestReload('htable', 'permissions')
        return { sipAccount: await withAddresses(row, tenant, actor), generatedPassword }
    } catch (error) {
        rethrowUniqueConflict(error, CONFLICT)
    }
}

export const updateSipAccount = async (actor: Actor, tenantId: string, id: string, input: UpdateSipAccountInput) => {
    assertTenantManage(actor, tenantId)
    assertInternalFields(actor, input)
    const tenant = await requireTenant(tenantId)
    const current = await requireAccount(tenantId, id)
    await assertReferences(tenant, {
        maxInbound: input.maxInbound !== undefined ? input.maxInbound : current.maxInbound,
        maxOutbound: input.maxOutbound !== undefined ? input.maxOutbound : current.maxOutbound,
        callerIdDidId: input.callerIdDidId,
        routePlanId: input.routePlanId,
    })

    const { addresses, ...fields } = input
    const authType = fields.authType ?? current.authType
    if (authType === 'digest' && !current.ha1)
        throw new AppError('Use o reset de senha para passar a conta para digest', 400)
    const currentAddresses = (await loadAddresses([id])).get(id) ?? []
    const finalAddresses = authType === 'ip' ? (addresses ?? currentAddresses) : []
    if (authType === 'ip' && finalAddresses.length === 0) {
        throw new AppError('Autenticação por IP exige ao menos um endereço', 400)
    }

    try {
        const row = await db.transaction(async (tx) => {
            const updated = Object.keys(fields).length
                ? requireReturned(await tx.update(sipAccounts).set(fields).where(eq(sipAccounts.id, id)).returning())
                : current
            await replaceAddresses(tx, id, finalAddresses)
            return updated
        })
        await requestReload('htable', 'permissions')
        return withAddresses(row, tenant, actor)
    } catch (error) {
        rethrowUniqueConflict(error, CONFLICT)
    }
}

// Senha nova (devolvida uma vez). Também liga o digest numa conta que era só por IP.
export const resetSipPassword = async (actor: Actor, tenantId: string, id: string) => {
    assertTenantManage(actor, tenantId)
    const tenant = await requireTenant(tenantId)
    const current = await requireAccount(tenantId, id)
    const generatedPassword = generatePassword()
    const rows = await db
        .update(sipAccounts)
        .set({ ha1: computeHa1(current.username, tenant.sipDomain, generatedPassword) })
        .where(eq(sipAccounts.id, id))
        .returning()
    await requestReload('htable')
    return { sipAccount: await withAddresses(requireReturned(rows), tenant, actor), generatedPassword }
}

export const deleteSipAccount = async (actor: Actor, tenantId: string, id: string) => {
    assertTenantManage(actor, tenantId)
    await requireAccount(tenantId, id)
    try {
        await db.delete(sipAccounts).where(eq(sipAccounts.id, id))
    } catch (error) {
        if (isReferencedRowError(error))
            throw new AppError('Conta é destino de DID: troque o destino antes de apagar', 409)
        throw error
    }
    await requestReload('htable', 'permissions')
}

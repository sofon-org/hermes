// Regras de usuários. super_admin gerencia qualquer um; admin só os usuários do próprio tenant e nunca cria admin.
// Ninguém muda o próprio papel ou status nem apaga a si mesmo. Senha sempre gerada pela API.
import { and, asc, count, eq, ilike, inArray, or, type SQL } from 'drizzle-orm'
import { db } from '../../db/client'
import { dids, sipAccounts, tenants, userDids, userSipAccounts, users } from '../../db/schema'
import { assertCanWriteNote, noteFor } from '../../lib/domain/internal-note'
import { type Actor, assertTenantAccess, isSuperAdmin } from '../../lib/domain/roles'
import { AppError, rethrowUniqueConflict } from '../../lib/errors'
import { pageWindow, paginate } from '../../lib/pagination'
import { requireReturned } from '../../lib/rows'
import { generatePassword, hashPassword } from '../../lib/security/password'
import { escapeLike } from '../../lib/sql'
import * as AuthService from '../auth/auth.service'
import type { CreateUserInput, ListUsersQuery, UpdateUserInput } from './schemas/user.schema'

type UserRow = typeof users.$inferSelect

const NOT_FOUND = 'user.not_found'
const EMAIL_CONFLICT = 'user.email_conflict'

type Scope = { didIds: string[]; sipAccountIds: string[] }
type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0]

const toPublicUser = (row: UserRow, actor: Pick<Actor, 'role'>, scope: Scope = { didIds: [], sipAccountIds: [] }) => ({
    ...scope,
    id: row.id,
    tenantId: row.tenantId,
    email: row.email,
    name: row.name,
    role: row.role,
    status: row.status,
    isOwner: row.isOwner,
    internalNote: noteFor(actor, row.internalNote),
    lastLoginAt: row.lastLoginAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
})

// Atribuições de vários usuários em duas consultas (listas e detalhe).
const loadScopes = async (userIds: string[]) => {
    const byUser = new Map<string, Scope>(userIds.map((id) => [id, { didIds: [], sipAccountIds: [] }]))
    if (userIds.length === 0) return byUser
    const [didRows, accountRows] = await Promise.all([
        db.select().from(userDids).where(inArray(userDids.userId, userIds)),
        db.select().from(userSipAccounts).where(inArray(userSipAccounts.userId, userIds)),
    ])
    for (const row of didRows) byUser.get(row.userId)?.didIds.push(row.didId)
    for (const row of accountRows) byUser.get(row.userId)?.sipAccountIds.push(row.sipAccountId)
    return byUser
}

const withScope = async (row: UserRow, actor: Actor) =>
    toPublicUser(row, actor, (await loadScopes([row.id])).get(row.id))

// Todo id precisa ser do tenant do usuário: conta os achados e responde 404 se faltar algum (nunca revela outro tenant).
const assertScopeBelongsToTenant = async (tenantId: string, input: Partial<Scope>) => {
    const didIds = [...new Set(input.didIds ?? [])]
    if (didIds.length) {
        const [found] = await db
            .select({ total: count() })
            .from(dids)
            .where(and(eq(dids.tenantId, tenantId), inArray(dids.id, didIds)))
        if (found?.total !== didIds.length) throw new AppError('sip_account.did_not_in_tenant', 404)
    }
    const accountIds = [...new Set(input.sipAccountIds ?? [])]
    if (accountIds.length) {
        const [found] = await db
            .select({ total: count() })
            .from(sipAccounts)
            .where(and(eq(sipAccounts.tenantId, tenantId), inArray(sipAccounts.id, accountIds)))
        if (found?.total !== accountIds.length) throw new AppError('sip_account.account_not_in_tenant', 404)
    }
}

// Troca as atribuições (só os campos informados). Escopo só vale para o papel user.
const replaceScope = async (tx: Tx, userId: string, input: Partial<Scope>) => {
    if (input.didIds) {
        await tx.delete(userDids).where(eq(userDids.userId, userId))
        if (input.didIds.length)
            await tx.insert(userDids).values([...new Set(input.didIds)].map((didId) => ({ userId, didId })))
    }
    if (input.sipAccountIds) {
        await tx.delete(userSipAccounts).where(eq(userSipAccounts.userId, userId))
        if (input.sipAccountIds.length)
            await tx
                .insert(userSipAccounts)
                .values([...new Set(input.sipAccountIds)].map((sipAccountId) => ({ userId, sipAccountId })))
    }
}

// Usuário visível para quem pede: de outro tenant (ou super_admin, para quem não é) é 404.
const requireVisible = async (actor: Actor, id: string) => {
    const [row] = await db.select().from(users).where(eq(users.id, id)).limit(1)
    if (!row) throw new AppError(NOT_FOUND, 404)
    if (!isSuperAdmin(actor) && (row.tenantId === null || row.tenantId !== actor.tenantId)) {
        throw new AppError(NOT_FOUND, 404)
    }
    return row
}

// admin só mexe em `user` do próprio tenant; super_admin em qualquer um.
const assertCanManage = (actor: Actor, target: Pick<UserRow, 'id' | 'role' | 'isOwner'>) => {
    if (target.id === actor.id) throw new AppError('user.self_update_forbidden', 403)
    // o dono só é tocado por ele mesmo (e por aqui nem ele): administradores nunca mexem nele
    if (target.isOwner) throw new AppError('user.owner_protected', 403)
    if (!isSuperAdmin(actor) && target.role !== 'user') throw new AppError('auth.forbidden', 403)
}

export const listUsers = async (actor: Actor, query: ListUsersQuery) => {
    const filters: SQL[] = []
    if (!isSuperAdmin(actor)) filters.push(eq(users.tenantId, actor.tenantId ?? ''))
    else if (query.tenantId) filters.push(eq(users.tenantId, query.tenantId))
    if (query.role) filters.push(eq(users.role, query.role))
    if (query.search) {
        const like = `%${escapeLike(query.search)}%`
        filters.push(or(ilike(users.name, like), ilike(users.email, like)) as SQL)
    }
    const where = filters.length ? and(...filters) : undefined
    const window = pageWindow(query)
    const page = await paginate(
        db
            .select()
            .from(users)
            .where(where)
            .orderBy(asc(users.name), asc(users.id))
            .limit(window.take)
            .offset(window.skip),
        db.select({ total: count() }).from(users).where(where),
        window,
    )
    const scopes = await loadScopes(page.records.map((row) => row.id))
    return { ...page, records: page.records.map((row) => toPublicUser(row, actor, scopes.get(row.id))) }
}

export const getUser = async (actor: Actor, id: string) => withScope(await requireVisible(actor, id), actor)

export const createUser = async (actor: Actor, { didIds, sipAccountIds, ...input }: CreateUserInput) => {
    assertCanWriteNote(actor, input)
    if (input.role === 'super_admin') {
        if (!isSuperAdmin(actor)) throw new AppError('auth.forbidden', 403)
        if (input.tenantId) throw new AppError('user.super_admin_no_tenant', 400)
    } else {
        if (!input.tenantId) throw new AppError('user.tenant_required', 400)
        assertTenantAccess(actor, input.tenantId)
        if (!isSuperAdmin(actor) && input.role !== 'user') throw new AppError('auth.forbidden', 403)
        const [tenant] = await db.select({ id: tenants.id }).from(tenants).where(eq(tenants.id, input.tenantId))
        if (!tenant) throw new AppError('tenant.not_found', 404)
        if (input.role === 'user') await assertScopeBelongsToTenant(input.tenantId, { didIds, sipAccountIds })
        else if (didIds?.length || sipAccountIds?.length) throw new AppError('user.assignments_user_only', 400)
    }

    const generatedPassword = generatePassword()
    try {
        const created = await db.transaction(async (tx) => {
            const row = requireReturned(
                await tx
                    .insert(users)
                    .values({ ...input, password: await hashPassword(generatedPassword) })
                    .returning(),
            )
            if (input.role === 'user') await replaceScope(tx, row.id, { didIds, sipAccountIds })
            return row
        })
        return { user: await withScope(created, actor), generatedPassword }
    } catch (error) {
        rethrowUniqueConflict(error, EMAIL_CONFLICT)
    }
}

export const updateUser = async (actor: Actor, id: string, { didIds, sipAccountIds, ...input }: UpdateUserInput) => {
    assertCanWriteNote(actor, input)
    const target = await requireVisible(actor, id)
    assertCanManage(actor, target)
    if (input.role && target.role === 'super_admin') throw new AppError('user.super_admin_role_fixed', 400)
    if (input.role === 'admin' && !isSuperAdmin(actor)) throw new AppError('auth.forbidden', 403)
    const hasScope = didIds !== undefined || sipAccountIds !== undefined
    if (hasScope && (input.role ?? target.role) !== 'user') throw new AppError('user.assignments_user_only', 400)
    if (hasScope && target.tenantId) await assertScopeBelongsToTenant(target.tenantId, { didIds, sipAccountIds })
    const row = await db.transaction(async (tx) => {
        const [updated] = Object.keys(input).length
            ? await tx.update(users).set(input).where(eq(users.id, id)).returning()
            : [target]
        // admin vê tudo: atribuição velha não pode voltar se ele for rebaixado depois
        if (input.role === 'admin') {
            await tx.delete(userDids).where(eq(userDids.userId, id))
            await tx.delete(userSipAccounts).where(eq(userSipAccounts.userId, id))
        } else await replaceScope(tx, id, { didIds, sipAccountIds })
        return requireReturned(updated ? [updated] : [])
    })
    await AuthService.invalidateUser(id)
    return withScope(row, actor)
}

// Gera uma senha nova, devolve uma vez e derruba todas as sessões da conta.
export const resetPassword = async (actor: Actor, id: string) => {
    const target = await requireVisible(actor, id)
    assertCanManage(actor, target)
    const generatedPassword = generatePassword()
    const rows = await db
        .update(users)
        .set({ password: await hashPassword(generatedPassword) })
        .where(eq(users.id, id))
        .returning()
    await Promise.all([AuthService.revokeAllSessions(id), AuthService.invalidateUser(id)])
    return { user: await withScope(requireReturned(rows), actor), generatedPassword }
}

export const deleteUser = async (actor: Actor, id: string) => {
    const target = await requireVisible(actor, id)
    assertCanManage(actor, target)
    await db.delete(users).where(eq(users.id, id))
    await Promise.all([AuthService.revokeAllSessions(id), AuthService.invalidateUser(id)])
}

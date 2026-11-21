// Regras de usuários. super_admin gerencia qualquer um; admin só os usuários do próprio tenant e nunca cria admin.
// Ninguém muda o próprio papel ou status nem apaga a si mesmo. Senha sempre gerada pela API.
import { and, asc, count, eq, ilike, or, type SQL } from 'drizzle-orm'
import { db } from '../../db/client'
import { tenants, users } from '../../db/schema'
import { type Actor, assertTenantAccess, isSuperAdmin } from '../../lib/domain/roles'
import { AppError, rethrowUniqueConflict } from '../../lib/errors'
import { pageWindow, paginate } from '../../lib/pagination'
import { requireReturned } from '../../lib/rows'
import { generatePassword, hashPassword } from '../../lib/security/password'
import { escapeLike } from '../../lib/sql'
import * as AuthService from '../auth/auth.service'
import type { CreateUserInput, ListUsersQuery, UpdateUserInput } from './schemas/user.schema'

type UserRow = typeof users.$inferSelect

const NOT_FOUND = 'Usuário não encontrado'
const EMAIL_CONFLICT = 'Já existe um usuário com esse e-mail'

const toPublicUser = (row: UserRow) => ({
    id: row.id,
    tenantId: row.tenantId,
    email: row.email,
    name: row.name,
    role: row.role,
    status: row.status,
    lastLoginAt: row.lastLoginAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
})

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
const assertCanManage = (actor: Actor, target: Pick<UserRow, 'id' | 'role'>) => {
    if (target.id === actor.id) throw new AppError('Não é permitido alterar a própria conta por esta rota', 403)
    if (!isSuperAdmin(actor) && target.role !== 'user') throw new AppError('Sem permissão', 403)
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
    return { ...page, records: page.records.map(toPublicUser) }
}

export const getUser = async (actor: Actor, id: string) => toPublicUser(await requireVisible(actor, id))

export const createUser = async (actor: Actor, input: CreateUserInput) => {
    if (input.role === 'super_admin') {
        if (!isSuperAdmin(actor)) throw new AppError('Sem permissão', 403)
        if (input.tenantId) throw new AppError('super_admin não pertence a um tenant', 400)
    } else {
        if (!input.tenantId) throw new AppError('Informe o tenant do usuário', 400)
        assertTenantAccess(actor, input.tenantId)
        if (!isSuperAdmin(actor) && input.role !== 'user') throw new AppError('Sem permissão', 403)
        const [tenant] = await db.select({ id: tenants.id }).from(tenants).where(eq(tenants.id, input.tenantId))
        if (!tenant) throw new AppError('Tenant não encontrado', 404)
    }

    const generatedPassword = generatePassword()
    try {
        const rows = await db
            .insert(users)
            .values({ ...input, password: await hashPassword(generatedPassword) })
            .returning()
        return { user: toPublicUser(requireReturned(rows)), generatedPassword }
    } catch (error) {
        rethrowUniqueConflict(error, EMAIL_CONFLICT)
    }
}

export const updateUser = async (actor: Actor, id: string, input: UpdateUserInput) => {
    const target = await requireVisible(actor, id)
    assertCanManage(actor, target)
    if (input.role && target.role === 'super_admin') throw new AppError('Papel de super_admin não muda', 400)
    if (input.role === 'admin' && !isSuperAdmin(actor)) throw new AppError('Sem permissão', 403)
    const rows = await db.update(users).set(input).where(eq(users.id, id)).returning()
    await AuthService.invalidateUser(id)
    return toPublicUser(requireReturned(rows))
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
    return { user: toPublicUser(requireReturned(rows)), generatedPassword }
}

export const deleteUser = async (actor: Actor, id: string) => {
    const target = await requireVisible(actor, id)
    assertCanManage(actor, target)
    await db.delete(users).where(eq(users.id, id))
    await Promise.all([AuthService.revokeAllSessions(id), AuthService.invalidateUser(id)])
}

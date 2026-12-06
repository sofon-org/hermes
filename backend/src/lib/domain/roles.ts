// Papéis e escopo de tenant num lugar só: guards, services e testes derivam daqui.
// super_admin é a equipe interna (vê tudo); admin e user só enxergam o próprio tenant.
import type { userRoleEnum } from '../../db/schema'
import type { ErrorCode } from '../error-codes'
import { AppError } from '../errors'

export type UserRole = (typeof userRoleEnum.enumValues)[number]

export const SUPER_ADMIN_ROLE = 'super_admin' as const satisfies UserRole
export const TENANT_ADMIN_ROLES = ['super_admin', 'admin'] as const satisfies readonly UserRole[]

export type Actor = { id: string; role: UserRole; tenantId: string | null; isOwner?: boolean }

export const isSuperAdmin = (actor: Pick<Actor, 'role'>) => actor.role === SUPER_ADMIN_ROLE

export const canManageTenant = (actor: Pick<Actor, 'role'>) =>
    (TENANT_ADMIN_ROLES as readonly UserRole[]).includes(actor.role)

// Recurso de outro tenant responde 404, nunca 403: não revela que o id existe.
export const assertTenantAccess = (actor: Actor, tenantId: string, notFoundCode: ErrorCode = 'tenant.not_found') => {
    if (isSuperAdmin(actor) || actor.tenantId === tenantId) return
    throw new AppError(notFoundCode, 404)
}

// Escrita em recurso do tenant: super_admin ou admin do próprio tenant.
export const assertTenantManage = (actor: Actor, tenantId: string) => {
    assertTenantAccess(actor, tenantId)
    if (!canManageTenant(actor)) throw new AppError('auth.forbidden', 403)
}

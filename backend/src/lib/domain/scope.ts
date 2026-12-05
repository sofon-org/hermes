// Escopo do usuário comum (role user): lista de permissão de DIDs e contas SIP do próprio tenant (ADR-0016).
// super_admin e admin não têm restrição (null). O escopo é lido por requisição: mudar a atribuição vale na hora.
import { and, eq, inArray, type SQL, sql } from 'drizzle-orm'
import { db } from '../../db/client'
import { dids, sipAccounts, userDids, userSipAccounts } from '../../db/schema'
import type { Actor } from './roles'

export type UserScope = { didIds: string[]; didNumbers: string[]; sipAccountIds: string[] }

export const isScoped = (actor: Pick<Actor, 'role'>) => actor.role === 'user'

// O join com o tenant descarta linha velha (DID que mudou de tenant) mesmo que alguém esqueça de apagá-la.
export const loadScope = async (actor: Actor): Promise<UserScope | null> => {
    if (!isScoped(actor)) return null
    const tenantId = actor.tenantId ?? ''
    const [didRows, accountRows] = await Promise.all([
        db
            .select({ id: dids.id, number: dids.number })
            .from(userDids)
            .innerJoin(dids, eq(dids.id, userDids.didId))
            .where(and(eq(userDids.userId, actor.id), eq(dids.tenantId, tenantId))),
        db
            .select({ id: sipAccounts.id })
            .from(userSipAccounts)
            .innerJoin(sipAccounts, eq(sipAccounts.id, userSipAccounts.sipAccountId))
            .where(and(eq(userSipAccounts.userId, actor.id), eq(sipAccounts.tenantId, tenantId))),
    ])
    return {
        didIds: didRows.map((row) => row.id),
        didNumbers: didRows.map((row) => row.number),
        sipAccountIds: accountRows.map((row) => row.id),
    }
}

// Lista vazia vira `false`: nunca descartar a condição, senão "sem atribuição" viraria "vê o tenant todo".
export const inList = (column: Parameters<typeof inArray>[0], values: string[]): SQL =>
    values.length ? inArray(column, values) : sql`false`

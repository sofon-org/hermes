// Regras de troncos (operadoras). Mudança reflete no drouting (destino), permissions (IP de entrada), dialplan
// (formato do número) e uac (REGISTER). Tronco em grupo não apaga (409): inative.
import { and, asc, count, eq, ilike, type SQL } from 'drizzle-orm'
import { db } from '../../db/client'
import { trunks } from '../../db/schema'
import { computeHa1 } from '../../lib/domain/sip'
import { AppError, isReferencedRowError, rethrowUniqueConflict } from '../../lib/errors'
import { pageWindow, paginate } from '../../lib/pagination'
import { requireReturned } from '../../lib/rows'
import { escapeLike } from '../../lib/sql'
import { requestReload } from '../kamailio/kamailio.publisher'
import type { CreateTrunkInput, ListTrunksQuery, UpdateTrunkInput } from './schemas/trunk.schema'

type TrunkRow = typeof trunks.$inferSelect

const NOT_FOUND = 'Tronco não encontrado'
const NAME_CONFLICT = 'Já existe um tronco com esse nome'
const TARGETS = ['drouting', 'dispatcher', 'permissions', 'dialplan', 'uac'] as const

const toPublicTrunk = (row: TrunkRow) => ({
    id: row.id,
    name: row.name,
    authType: row.authType,
    host: row.host,
    port: row.port,
    transport: row.transport,
    inboundAddress: row.inboundAddress,
    numberFormat: row.numberFormat,
    techPrefix: row.techPrefix,
    username: row.username,
    authRealm: row.authRealm,
    hasCredentials: row.ha1 !== null,
    status: row.status,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
})

export const requireTrunk = async (id: string) => {
    const [row] = await db.select().from(trunks).where(eq(trunks.id, id)).limit(1)
    if (!row) throw new AppError(NOT_FOUND, 404)
    return row
}

// Credenciais finais depois de mesclar o input com o que está no banco. IP descarta credencial; REGISTER exige as três.
const resolveCredentials = (
    current: Pick<TrunkRow, 'authType' | 'username' | 'authRealm' | 'ha1'> | null,
    input: {
        authType?: TrunkRow['authType']
        username?: string | null
        authRealm?: string | null
        password?: string | null
    },
) => {
    const authType = input.authType ?? current?.authType ?? 'ip'
    if (authType === 'ip') return { authType, username: null, authRealm: null, ha1: null }

    const username = input.username !== undefined ? input.username : (current?.username ?? null)
    const authRealm = input.authRealm !== undefined ? input.authRealm : (current?.authRealm ?? null)
    const credentialsChanged =
        current?.authType !== 'register' || username !== current?.username || authRealm !== current?.authRealm
    if (!username || !authRealm) throw new AppError('Tronco por REGISTER exige usuário e realm', 400)
    if (input.password) return { authType, username, authRealm, ha1: computeHa1(username, authRealm, input.password) }
    if (credentialsChanged || !current?.ha1) throw new AppError('Informe a senha do REGISTER', 400)
    return { authType, username, authRealm, ha1: current.ha1 }
}

export const listTrunks = async (query: ListTrunksQuery) => {
    const filters: SQL[] = []
    if (query.status) filters.push(eq(trunks.status, query.status))
    if (query.search) filters.push(ilike(trunks.name, `%${escapeLike(query.search)}%`))
    const where = filters.length ? and(...filters) : undefined
    const window = pageWindow(query)
    const page = await paginate(
        db
            .select()
            .from(trunks)
            .where(where)
            .orderBy(asc(trunks.name), asc(trunks.id))
            .limit(window.take)
            .offset(window.skip),
        db.select({ total: count() }).from(trunks).where(where),
        window,
    )
    return { ...page, records: page.records.map(toPublicTrunk) }
}

export const getTrunk = async (id: string) => toPublicTrunk(await requireTrunk(id))

export const createTrunk = async ({ password, ...input }: CreateTrunkInput) => {
    const credentials = resolveCredentials(null, { ...input, password })
    try {
        const trunk = toPublicTrunk(
            requireReturned(
                await db
                    .insert(trunks)
                    .values({ ...input, ...credentials })
                    .returning(),
            ),
        )
        await requestReload(...TARGETS)
        return trunk
    } catch (error) {
        rethrowUniqueConflict(error, NAME_CONFLICT)
    }
}

export const updateTrunk = async (id: string, { password, ...input }: UpdateTrunkInput) => {
    const current = await requireTrunk(id)
    const touchesCredentials = ['authType', 'username', 'authRealm'].some((key) => key in input) || password
    const credentials = touchesCredentials ? resolveCredentials(current, { ...input, password }) : {}
    try {
        const rows = await db
            .update(trunks)
            .set({ ...input, ...credentials })
            .where(eq(trunks.id, id))
            .returning()
        await requestReload(...TARGETS)
        return toPublicTrunk(requireReturned(rows))
    } catch (error) {
        rethrowUniqueConflict(error, NAME_CONFLICT)
    }
}

export const deleteTrunk = async (id: string) => {
    await requireTrunk(id)
    try {
        await db.delete(trunks).where(eq(trunks.id, id))
    } catch (error) {
        if (isReferencedRowError(error))
            throw new AppError('Tronco está em grupo de tronco: tire do grupo ou inative em vez de apagar', 409)
        throw error
    }
    await requestReload(...TARGETS)
}

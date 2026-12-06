// Usuários do painel. super_admin é a equipe interna (sem tenant); admin e user pertencem a um tenant.
import { sql } from 'drizzle-orm'
import { boolean, check, index, pgEnum, pgTable, primaryKey, text, timestamp, uniqueIndex, varchar } from 'drizzle-orm/pg-core'
import { citext } from '../../custom-types'
import { id, timestamps } from '../columns'
import { dids } from '../dids/dids.schema'
import { sipAccounts } from '../sip-accounts/sip-accounts.schema'
import { tenants } from '../tenants/tenants.schema'

export const userRoleEnum = pgEnum('user_role', ['super_admin', 'admin', 'user'])
export const userStatusEnum = pgEnum('user_status', ['active', 'blocked', 'inactive'])

export const users = pgTable(
    'users',
    {
        id: id(),
        // observação da equipe do provedor, nunca exposta ao tenant
        internalNote: text('internal_note'),
        tenantId: text('tenant_id').references(() => tenants.id, { onDelete: 'cascade' }),
        email: citext('email').notNull().unique(),
        name: varchar('name', { length: 255 }).notNull(),
        password: text('password').notNull(),
        role: userRoleEnum('role').notNull().default('user'),
        status: userStatusEnum('status').notNull().default('active'),
        // dono do sistema: o super_admin do primeiro acesso. Só existe um e nenhum outro usuário mexe nele
        isOwner: boolean('is_owner').notNull().default(false),
        lastLoginAt: timestamp('last_login_at', { withTimezone: true, precision: 3 }),
        ...timestamps(),
    },
    (table) => [
        index('users_tenant_id_idx').on(table.tenantId),
        uniqueIndex('users_single_owner').on(table.isOwner).where(sql`${table.isOwner}`),
        check('users_owner_super_admin', sql`not ${table.isOwner} or ${table.role} = 'super_admin'`),
        // super_admin nunca tem tenant; admin e user sempre têm
        check(
            'users_role_tenant',
            sql`(${table.role} = 'super_admin' and ${table.tenantId} is null) or (${table.role} <> 'super_admin' and ${table.tenantId} is not null)`,
        ),
    ],
)

// Escopo do usuário comum (role user): só enxerga os DIDs e contas SIP listados aqui. Lista de permissão: sem linha, sem acesso.
// Mudar o DID de tenant ou devolvê-lo ao estoque apaga as linhas à mão (o cascade só cobre DELETE).
export const userDids = pgTable(
    'user_dids',
    {
        userId: text('user_id')
            .notNull()
            .references(() => users.id, { onDelete: 'cascade' }),
        didId: text('did_id')
            .notNull()
            .references(() => dids.id, { onDelete: 'cascade' }),
    },
    (table) => [primaryKey({ columns: [table.userId, table.didId] }), index('user_dids_did_id_idx').on(table.didId)],
)

export const userSipAccounts = pgTable(
    'user_sip_accounts',
    {
        userId: text('user_id')
            .notNull()
            .references(() => users.id, { onDelete: 'cascade' }),
        sipAccountId: text('sip_account_id')
            .notNull()
            .references(() => sipAccounts.id, { onDelete: 'cascade' }),
    },
    (table) => [
        primaryKey({ columns: [table.userId, table.sipAccountId] }),
        index('user_sip_accounts_sip_account_id_idx').on(table.sipAccountId),
    ],
)

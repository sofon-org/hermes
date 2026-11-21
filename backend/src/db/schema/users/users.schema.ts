// Usuários do painel. super_admin é a equipe interna (sem tenant); admin e user pertencem a um tenant.
import { sql } from 'drizzle-orm'
import { check, index, pgEnum, pgTable, text, timestamp, varchar } from 'drizzle-orm/pg-core'
import { citext } from '../../custom-types'
import { id, timestamps } from '../columns'
import { tenants } from '../tenants/tenants.schema'

export const userRoleEnum = pgEnum('user_role', ['super_admin', 'admin', 'user'])
export const userStatusEnum = pgEnum('user_status', ['active', 'blocked', 'inactive'])

export const users = pgTable(
    'users',
    {
        id: id(),
        tenantId: text('tenant_id').references(() => tenants.id, { onDelete: 'cascade' }),
        email: citext('email').notNull().unique(),
        name: varchar('name', { length: 255 }).notNull(),
        password: text('password').notNull(),
        role: userRoleEnum('role').notNull().default('user'),
        status: userStatusEnum('status').notNull().default('active'),
        lastLoginAt: timestamp('last_login_at', { withTimezone: true, precision: 3 }),
        ...timestamps(),
    },
    (table) => [
        index('users_tenant_id_idx').on(table.tenantId),
        // super_admin nunca tem tenant; admin e user sempre têm
        check(
            'users_role_tenant',
            sql`(${table.role} = 'super_admin' and ${table.tenantId} is null) or (${table.role} <> 'super_admin' and ${table.tenantId} is not null)`,
        ),
    ],
)

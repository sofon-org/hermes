// Destino bloqueado: prefixo E.164 (sem "+") que nenhuma conta SIP disca (CONTEXT.md). Lista global.
import { sql } from 'drizzle-orm'
import { check, pgTable, varchar } from 'drizzle-orm/pg-core'
import { id, timestamps } from '../columns'

export const blockedDestinations = pgTable(
    'blocked_destinations',
    {
        id: id(),
        prefix: varchar('prefix', { length: 32 }).notNull().unique(),
        description: varchar('description', { length: 255 }).notNull(),
        ...timestamps(),
    },
    (table) => [check('blocked_destinations_prefix_digits', sql`${table.prefix} ~ '^[0-9]+$'`)],
)

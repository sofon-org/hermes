// Plano de rotas: conjunto de rotas (prefixo -> grupo de tronco) ligado ao tenant e, opcionalmente, à conta SIP.
import { sql } from 'drizzle-orm'
import { check, index, integer, pgTable, serial, text, uniqueIndex, varchar } from 'drizzle-orm/pg-core'
import { citext } from '../../custom-types'
import { id, timestamps } from '../columns'
import { trunkGroups } from '../trunk-groups/trunk-groups.schema'

export const routePlans = pgTable('route_plans', {
    id: id(),
    // id inteiro do grupo de regras no drouting do Kamailio (dr_rules.groupid)
    drGroupId: serial('dr_group_id').notNull().unique(),
    name: citext('name').notNull().unique(),
    ...timestamps(),
})

// Rota: prefixo do número E.164 sem o "+" (ex: 5511 fixo SP, 55119 móvel SP). O prefixo mais longo vence; empate, a prioridade.
export const outboundRoutes = pgTable(
    'outbound_routes',
    {
        id: id(),
        routePlanId: text('route_plan_id')
            .notNull()
            .references(() => routePlans.id, { onDelete: 'cascade' }),
        name: varchar('name', { length: 255 }).notNull(),
        prefix: varchar('prefix', { length: 32 }).notNull(),
        trunkGroupId: text('trunk_group_id')
            .notNull()
            .references(() => trunkGroups.id, { onDelete: 'restrict' }),
        priority: integer('priority').notNull().default(0),
        ...timestamps(),
    },
    (table) => [
        index('outbound_routes_route_plan_id_idx').on(table.routePlanId),
        index('outbound_routes_trunk_group_id_idx').on(table.trunkGroupId),
        uniqueIndex('outbound_routes_plan_prefix_priority_unique').on(table.routePlanId, table.prefix, table.priority),
        check('outbound_routes_prefix_digits', sql`${table.prefix} ~ '^[0-9]*$'`),
    ],
)

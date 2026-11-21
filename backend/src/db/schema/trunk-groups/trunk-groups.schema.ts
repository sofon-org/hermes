// Grupo de tronco: lista ordenada de troncos com failover (CONTEXT.md). `position` é a ordem de tentativa.
import { index, integer, pgTable, primaryKey, serial, text, uniqueIndex } from 'drizzle-orm/pg-core'
import { citext } from '../../custom-types'
import { id, timestamps } from '../columns'
import { trunks } from '../trunks/trunks.schema'

export const trunkGroups = pgTable('trunk_groups', {
    id: id(),
    // id inteiro da lista no drouting do Kamailio (dr_gw_lists.id)
    listId: serial('list_id').notNull().unique(),
    name: citext('name').notNull().unique(),
    ...timestamps(),
})

export const trunkGroupMembers = pgTable(
    'trunk_group_members',
    {
        trunkGroupId: text('trunk_group_id')
            .notNull()
            .references(() => trunkGroups.id, { onDelete: 'cascade' }),
        trunkId: text('trunk_id')
            .notNull()
            .references(() => trunks.id, { onDelete: 'restrict' }),
        position: integer('position').notNull(),
    },
    (table) => [
        primaryKey({ columns: [table.trunkGroupId, table.trunkId] }),
        uniqueIndex('trunk_group_members_position_unique').on(table.trunkGroupId, table.position),
        index('trunk_group_members_trunk_id_idx').on(table.trunkId),
    ],
)

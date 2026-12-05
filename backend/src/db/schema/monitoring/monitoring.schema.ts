// Monitoramento: estado atual de cada tronco (sondado por OPTIONS) e de cada conta SIP (registrada ou não), e o histórico
// de mudanças. Quem grava é o job de monitoramento do worker; o painel só lê.
import { bigserial, index, integer, pgEnum, pgTable, primaryKey, text, timestamp } from 'drizzle-orm/pg-core'

export const monitorEntityEnum = pgEnum('monitor_entity', ['trunk', 'extension'])
// trunk: up | down. extension: online | offline.
export const monitorStateEnum = pgEnum('monitor_state_value', ['up', 'down', 'online', 'offline'])

export const monitorState = pgTable(
    'monitor_state',
    {
        entityType: monitorEntityEnum('entity_type').notNull(),
        entityId: text('entity_id').notNull(),
        state: monitorStateEnum('state').notNull(),
        // desde quando está neste estado
        since: timestamp('since', { withTimezone: true, precision: 3 }).notNull(),
        checkedAt: timestamp('checked_at', { withTimezone: true, precision: 3 }).notNull(),
        // IP e user-agent do registro (ramal) ou motivo da queda (tronco)
        detail: text('detail'),
    },
    (table) => [primaryKey({ columns: [table.entityType, table.entityId] })],
)

export const monitorEvents = pgTable(
    'monitor_events',
    {
        id: bigserial('id', { mode: 'number' }).primaryKey(),
        entityType: monitorEntityEnum('entity_type').notNull(),
        entityId: text('entity_id').notNull(),
        // nome na hora do evento (o tronco ou a conta pode ser apagado depois)
        name: text('name').notNull(),
        tenantId: text('tenant_id'),
        state: monitorStateEnum('state').notNull(),
        at: timestamp('at', { withTimezone: true, precision: 3 }).notNull().defaultNow(),
        // quanto tempo durou o estado anterior, em segundos
        previousSeconds: integer('previous_seconds'),
        detail: text('detail'),
    },
    (table) => [
        index('monitor_events_at_idx').on(table.at),
        index('monitor_events_entity_idx').on(table.entityType, table.entityId),
    ],
)

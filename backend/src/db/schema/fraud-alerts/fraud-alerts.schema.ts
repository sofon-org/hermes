// Alerta de fraude: conta SIP que passou do limite de chamadas para operadora num minuto. Na v1 só registra e publica o
// evento; o bloqueio automático por comportamento fica para depois. Um alerta por conta por minuto (unique).
import { index, integer, pgTable, text, timestamp, uniqueIndex } from 'drizzle-orm/pg-core'
import { id } from '../columns'
import { sipAccounts } from '../sip-accounts/sip-accounts.schema'
import { tenants } from '../tenants/tenants.schema'

export const fraudAlertKinds = ['volume', 'rate_limit', 'minutes_cap', 'destination'] as const

export const fraudAlerts = pgTable(
    'fraud_alerts',
    {
        id: id(),
        tenantId: text('tenant_id')
            .notNull()
            .references(() => tenants.id, { onDelete: 'cascade' }),
        sipAccountId: text('sip_account_id')
            .notNull()
            .references(() => sipAccounts.id, { onDelete: 'cascade' }),
        // volume: passou do valor do servidor; rate_limit e destination: recusas na janela (ADR-0026); minutes_cap: teto do dia
        kind: text('kind', { enum: fraudAlertKinds }).notNull().default('volume'),
        callsPerMinute: integer('calls_per_minute').notNull(),
        // início do minuto em que o limite estourou
        windowStart: timestamp('window_start', { withTimezone: true, precision: 3 }).notNull(),
        createdAt: timestamp('created_at', { withTimezone: true, precision: 3 }).notNull().defaultNow(),
    },
    (table) => [
        uniqueIndex('fraud_alerts_account_kind_window_unique').on(table.sipAccountId, table.kind, table.windowStart),
        index('fraud_alerts_tenant_id_idx').on(table.tenantId),
        index('fraud_alerts_created_at_idx').on(table.createdAt),
    ],
)

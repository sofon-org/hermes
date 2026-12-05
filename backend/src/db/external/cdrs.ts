// Tabela cdrs (particionada por mês, criada em drizzle/0006_cdrs.sql) só para consulta. Fica fora de db/schema de propósito:
// o drizzle-kit não sabe particionar e tentaria recriá-la. Quem grava é o Kamailio (kamailio.cfg, route CDR_WRITE).
import { bigint, integer, pgTable, text, timestamp } from 'drizzle-orm/pg-core'

export const cdrDirections = ['outbound', 'inbound', 'internal'] as const

export const cdrs = pgTable('cdrs', {
    id: bigint('id', { mode: 'number' }).generatedAlwaysAsIdentity(),
    callId: text('call_id').notNull(),
    direction: text('direction', { enum: cdrDirections }).notNull(),
    tenantId: text('tenant_id'),
    sipAccountId: text('sip_account_id'),
    trunkId: text('trunk_id'),
    did: text('did'),
    src: text('src'),
    dst: text('dst'),
    startedAt: timestamp('started_at', { withTimezone: true, precision: 3 }).notNull(),
    answeredAt: timestamp('answered_at', { withTimezone: true, precision: 3 }),
    endedAt: timestamp('ended_at', { withTimezone: true, precision: 3 }).notNull(),
    duration: integer('duration').notNull(),
    sipCode: integer('sip_code').notNull(),
    q850Cause: integer('q850_cause'),
    rejectIp: text('reject_ip'),
})

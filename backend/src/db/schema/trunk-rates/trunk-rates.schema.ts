// Tarifa do tronco: custo por minuto de um prefixo de destino (E.164 sem "+"). Alimenta a ordenação por custo do grupo
// de tronco (CONTEXT.md, "Ordenação por custo") e o custo estimado do CDR. O prefixo mais longo que casa vence.
import { sql } from 'drizzle-orm'
import { check, integer, numeric, pgTable, text, uniqueIndex, varchar } from 'drizzle-orm/pg-core'
import { id, timestamps } from '../columns'
import { trunks } from '../trunks/trunks.schema'

export const trunkRates = pgTable(
    'trunk_rates',
    {
        id: id(),
        trunkId: text('trunk_id')
            .notNull()
            .references(() => trunks.id, { onDelete: 'cascade' }),
        prefix: varchar('prefix', { length: 32 }).notNull(),
        // numeric volta como texto no driver: a conta de custo usa Number só na borda (cdrs.cost.ts)
        costPerMinute: numeric('cost_per_minute', { precision: 12, scale: 6 }).notNull(),
        // a chamada é cobrada em blocos desse tamanho (1 = por segundo, 60 = por minuto cheio)
        incrementSeconds: integer('increment_seconds').notNull().default(1),
        // taxa fixa por discagem atendida, somada ao custo por minuto
        connectionFee: numeric('connection_fee', { precision: 12, scale: 6 }).notNull().default('0'),
        // duração mínima cobrada (0 = sem mínimo); o incremento vale depois dela
        minSeconds: integer('min_seconds').notNull().default(0),
        ...timestamps(),
    },
    (table) => [
        uniqueIndex('trunk_rates_trunk_prefix_unique').on(table.trunkId, table.prefix),
        check('trunk_rates_prefix_digits', sql`${table.prefix} ~ '^[0-9]+$'`),
        check('trunk_rates_cost_non_negative', sql`${table.costPerMinute} >= 0`),
        check('trunk_rates_connection_fee_non_negative', sql`${table.connectionFee} >= 0`),
        check('trunk_rates_min_seconds_range', sql`${table.minSeconds} between 0 and 3600`),
        check('trunk_rates_increment_range', sql`${table.incrementSeconds} between 1 and 3600`),
    ],
)

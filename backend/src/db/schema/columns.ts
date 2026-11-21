// Colunas repetidas em toda tabela: id CUID2 e timestamps timestamptz(3), `updatedAt` atualizado pelo Drizzle.
import { createId } from '@paralleldrive/cuid2'
import { text, timestamp } from 'drizzle-orm/pg-core'

export const id = () =>
    text('id')
        .primaryKey()
        .$defaultFn(() => createId())

export const timestamps = () => ({
    createdAt: timestamp('created_at', { withTimezone: true, precision: 3 }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true, precision: 3 })
        .notNull()
        .defaultNow()
        .$onUpdate(() => new Date()),
})

// Configurações globais do servidor (chave e valor): domínio SIP base, plano de rotas padrão e quando o bootstrap rodou.
import { pgTable, text } from 'drizzle-orm/pg-core'
import { timestamps } from '../columns'

export const systemSettings = pgTable('system_settings', {
    key: text('key').primaryKey(),
    value: text('value').notNull(),
    ...timestamps(),
})

// Tipos de coluna customizados do Drizzle que o dialeto pg-core não traz de fábrica.
import { customType } from 'drizzle-orm/pg-core'

// Texto case-insensitive (extensão citext, criada na primeira migration), usado em e-mail, domínio SIP e nomes únicos.
export const citext = customType<{ data: string }>({ dataType: () => 'citext' })

// jsonb que entrega o objeto ou array direto ao driver. O `jsonb` do Drizzle faz JSON.stringify antes e o Bun.SQL
// embrulha esse texto de novo como string JSON (jsonb_typeof = string), o que quebra `->>` e índice por caminho.
export const jsonb = customType<{ data: unknown; driverData: unknown }>({
    dataType: () => 'jsonb',
    toDriver: (value: unknown) => value,
    fromDriver: (value: unknown) => {
        if (typeof value !== 'string') return value
        try {
            return JSON.parse(value)
        } catch {
            return value
        }
    },
})

// inet do Postgres: endereço IP validado pelo próprio banco (autenticação por IP e destino do DID).
export const inet = customType<{ data: string }>({ dataType: () => 'inet' })

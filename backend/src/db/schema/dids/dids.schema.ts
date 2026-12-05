// DID: número público E.164 com o destino da chamada de entrada (CONTEXT.md). Não guarda a operadora: a entrada vale de
// qualquer tronco cadastrado e portar os números não exige mexer no cadastro (ADR-0008). Sem tenant o DID está em estoque
// (comprado e livre, sem destino): o Kamailio não o conhece e a chamada recebe 404/1 (ADR-0010).
import { sql } from 'drizzle-orm'
import { type AnyPgColumn, check, index, integer, pgEnum, pgTable, text, varchar } from 'drizzle-orm/pg-core'
import { inet } from '../../custom-types'
import { id, timestamps } from '../columns'
// Import circular com sip-accounts.schema de propósito: espelha a FK circular do banco (DID -> conta de destino, conta -> DID
// padrão de CallerID). As referências são preguiçosas (`(): AnyPgColumn =>`), então a ordem de carga não importa.
import { sipAccounts } from '../sip-accounts/sip-accounts.schema'
import { tenants } from '../tenants/tenants.schema'

export const didDestinationTypeEnum = pgEnum('did_destination_type', ['sip_account', 'ip'])

export const dids = pgTable(
    'dids',
    {
        id: id(),
        // observação da equipe do provedor, nunca exposta ao tenant
        internalNote: text('internal_note'),
        // E.164 sem o "+" (ex: 5511912345678), mesmo formato da normalização
        number: varchar('number', { length: 16 }).notNull().unique(),
        tenantId: text('tenant_id').references(() => tenants.id, { onDelete: 'restrict' }),
        destinationType: didDestinationTypeEnum('destination_type'),
        // restrict: apagar conta que ainda recebe um DID vira 409 (trocar o destino antes)
        destinationSipAccountId: text('destination_sip_account_id').references((): AnyPgColumn => sipAccounts.id, {
            onDelete: 'restrict',
        }),
        destinationAddress: inet('destination_address'),
        destinationPort: integer('destination_port'),
        ...timestamps(),
    },
    (table) => [
        index('dids_tenant_id_idx').on(table.tenantId),
        index('dids_destination_sip_account_id_idx').on(table.destinationSipAccountId),
        check('dids_number_e164', sql`${table.number} ~ '^[1-9][0-9]{7,14}$'`),
        // estoque (sem tenant) não tem destino; com tenant o destino é obrigatório e coerente
        check(
            'dids_destination',
            sql`(${table.tenantId} is null and ${table.destinationType} is null and ${table.destinationSipAccountId} is null and ${table.destinationAddress} is null and ${table.destinationPort} is null) or (${table.tenantId} is not null and ((${table.destinationType} = 'sip_account' and ${table.destinationSipAccountId} is not null and ${table.destinationAddress} is null) or (${table.destinationType} = 'ip' and ${table.destinationAddress} is not null)))`,
        ),
    ],
)

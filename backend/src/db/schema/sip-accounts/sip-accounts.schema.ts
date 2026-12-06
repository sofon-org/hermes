// Conta SIP: identidade de telefonia de um tenant, autenticada por senha (digest) ou por IP (CONTEXT.md).
import { sql } from 'drizzle-orm'
import {
    type AnyPgColumn,
    boolean,
    check,
    index,
    integer,
    pgEnum,
    pgTable,
    text,
    uniqueIndex,
    varchar,
} from 'drizzle-orm/pg-core'
import { citext, inet } from '../../custom-types'
import { id, timestamps } from '../columns'
// Import circular com dids.schema de propósito: espelha a FK circular do banco (DID -> conta de destino, conta -> DID
// padrão de CallerID). As referências são preguiçosas (`(): AnyPgColumn =>`), então a ordem de carga não importa.
import { dids } from '../dids/dids.schema'
import { routePlans } from '../route-plans/route-plans.schema'
import { tenants } from '../tenants/tenants.schema'

export const sipAccountAuthTypeEnum = pgEnum('sip_account_auth_type', ['digest', 'ip'])
export const sipAccountStatusEnum = pgEnum('sip_account_status', ['active', 'blocked'])

export const sipAccounts = pgTable(
    'sip_accounts',
    {
        id: id(),
        // observação da equipe do provedor, nunca exposta ao tenant
        internalNote: text('internal_note'),
        tenantId: text('tenant_id')
            .notNull()
            .references(() => tenants.id, { onDelete: 'cascade' }),
        // parte usuário do SIP (ex: 1001), única dentro do domínio do tenant
        username: citext('username').notNull(),
        authType: sipAccountAuthTypeEnum('auth_type').notNull().default('digest'),
        // md5(usuário:domínio:senha). A senha é gerada pela API, mostrada uma vez e nunca guardada.
        ha1: text('ha1'),
        status: sipAccountStatusEnum('status').notNull().default('active'),
        // sublimites de canais (nulo = só vale o do tenant)
        maxInbound: integer('max_inbound'),
        maxOutbound: integer('max_outbound'),
        // ADR-0026: sublimites de CPS e de chamadas por minuto (nulo = vale o do tenant)
        maxCps: integer('max_cps'),
        maxCallsPerMinute: integer('max_calls_per_minute'),
        // sublimite do teto de minutos por dia (nulo = vale o do tenant)
        maxDailyMinutes: integer('max_daily_minutes'),
        // ADR-0025: prefixos E.164 extras que a conta não disca (somam aos do tenant e aos globais)
        blockedPrefixes: text('blocked_prefixes').array().notNull().default(sql`'{}'`),
        // DDD padrão para número local discado sem DDD
        areaCode: varchar('area_code', { length: 2 }).notNull(),
        // DID padrão: substitui o CallerID que não é do tenant
        callerIdDidId: text('caller_id_did_id').references((): AnyPgColumn => dids.id, { onDelete: 'set null' }),
        // exceção: aceita CallerID que não é DID do tenant (ex: número portado mantido em outra operadora)
        allowExternalCallerId: boolean('allow_external_caller_id').notNull().default(false),
        // plano de rotas próprio (nulo = o do tenant)
        routePlanId: text('route_plan_id').references(() => routePlans.id, { onDelete: 'restrict' }),
        ...timestamps(),
    },
    (table) => [
        uniqueIndex('sip_accounts_tenant_username_unique').on(table.tenantId, table.username),
        index('sip_accounts_caller_id_did_id_idx').on(table.callerIdDidId),
        index('sip_accounts_route_plan_id_idx').on(table.routePlanId),
        check(
            'sip_accounts_daily_minutes_positive',
            sql`${table.maxDailyMinutes} is null or ${table.maxDailyMinutes} > 0`,
        ),
        check('sip_accounts_cps_positive', sql`${table.maxCps} is null or ${table.maxCps} > 0`),
        check(
            'sip_accounts_calls_per_minute_positive',
            sql`${table.maxCallsPerMinute} is null or ${table.maxCallsPerMinute} > 0`,
        ),
        check('sip_accounts_area_code', sql`${table.areaCode} ~ '^[1-9][0-9]$'`),
        check('sip_accounts_digest_ha1', sql`${table.authType} = 'ip' or ${table.ha1} is not null`),
        check(
            'sip_accounts_channels_positive',
            sql`coalesce(${table.maxInbound}, 0) >= 0 and coalesce(${table.maxOutbound}, 0) >= 0`,
        ),
    ],
)

// IPs de uma conta com autenticação por IP (PABX do tenant com IP fixo). Um IP pertence a uma conta só.
export const sipAccountAddresses = pgTable(
    'sip_account_addresses',
    {
        id: id(),
        sipAccountId: text('sip_account_id')
            .notNull()
            .references(() => sipAccounts.id, { onDelete: 'cascade' }),
        address: inet('address').notNull().unique(),
        ...timestamps(),
    },
    (table) => [index('sip_account_addresses_sip_account_id_idx').on(table.sipAccountId)],
)

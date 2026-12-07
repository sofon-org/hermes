// Tenant: uma empresa cliente, um contrato no IXC (CONTEXT.md). Isolado dos outros, com domínio SIP próprio (ADR-0006).

import { sql } from 'drizzle-orm'
import {
    type AnyPgColumn,
    bigint,
    boolean,
    check,
    index,
    integer,
    pgEnum,
    pgTable,
    text,
    varchar,
} from 'drizzle-orm/pg-core'
import { citext } from '../../custom-types'
import { id, timestamps } from '../columns'
import { routePlans } from '../route-plans/route-plans.schema'

export const tenantStatusEnum = pgEnum('tenant_status', ['active', 'blocked'])
// quem bloqueou: manual (painel) nunca é desfeito pela sincronização do IXC; ixc é desfeito quando o contrato volta a valer
export const tenantBlockSourceEnum = pgEnum('tenant_block_source', ['manual', 'ixc'])

export const tenants = pgTable(
    'tenants',
    {
        id: id(),
        // observação da equipe do provedor, nunca exposta ao tenant
        internalNote: text('internal_note'),
        name: varchar('name', { length: 255 }).notNull(),
        // contrato no IXC; nulo até a integração (fase 7). unique permite vários nulos.
        ixcContractId: bigint('ixc_contract_id', { mode: 'number' }).unique(),
        // domínio SIP exclusivo (ex: empresa.voip.dominio), sempre minúsculo
        sipDomain: citext('sip_domain').notNull().unique(),
        status: tenantStatusEnum('status').notNull().default('active'),
        blockedBy: tenantBlockSourceEnum('blocked_by'),
        // limite de canais do tenant, separado por entrada e saída
        maxInbound: integer('max_inbound').notNull().default(10),
        maxOutbound: integer('max_outbound').notNull().default(10),
        // ADR-0026: CPS do tenant (soma das contas) e limite de chamadas por minuto (nulo = só alerta de fraude)
        maxCps: integer('max_cps').notNull().default(10),
        maxCallsPerMinute: integer('max_calls_per_minute'),
        // teto de minutos de saída por dia no fuso do tenant (nulo = sem teto)
        maxDailyMinutes: integer('max_daily_minutes'),
        // ADR-0025: chave de internacional (desligada por padrão) e prefixos E.164 extras que o tenant não disca
        allowInternational: boolean('allow_international').notNull().default(false),
        blockedPrefixes: text('blocked_prefixes').array().notNull().default(sql`'{}'`),
        // fuso horário da empresa (nome IANA): só muda como as telas mostram horário, os instantes são guardados em UTC
        timezone: text('timezone').notNull().default('America/Sao_Paulo'),
        // plano de rotas padrão das contas SIP que não têm um próprio
        routePlanId: text('route_plan_id')
            .notNull()
            .references((): AnyPgColumn => routePlans.id, { onDelete: 'restrict' }),
        ...timestamps(),
    },
    (table) => [
        index('tenants_route_plan_id_idx').on(table.routePlanId),
        check('tenants_daily_minutes_positive', sql`${table.maxDailyMinutes} is null or ${table.maxDailyMinutes} > 0`),
        check('tenants_cps_positive', sql`${table.maxCps} >= 0`),
        check(
            'tenants_calls_per_minute_positive',
            sql`${table.maxCallsPerMinute} is null or ${table.maxCallsPerMinute} > 0`,
        ),
        check('tenants_channels_positive', sql`${table.maxInbound} >= 0 and ${table.maxOutbound} >= 0`),
        check(
            'tenants_blocked_by',
            sql`(${table.status} = 'blocked' and ${table.blockedBy} is not null) or (${table.status} = 'active' and ${table.blockedBy} is null)`,
        ),
    ],
)

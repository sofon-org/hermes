// Tronco: a conexão com uma operadora (CONTEXT.md). Autentica por IP ou por REGISTER e define o formato do número.
import { sql } from 'drizzle-orm'
import { check, integer, pgEnum, pgTable, serial, text, varchar } from 'drizzle-orm/pg-core'
import { citext, inet } from '../../custom-types'
import { id, timestamps } from '../columns'

export const trunkAuthTypeEnum = pgEnum('trunk_auth_type', ['ip', 'register'])
export const sipTransportEnum = pgEnum('sip_transport', ['udp', 'tcp'])
// formato do número de destino que a operadora espera (a reescrita sai do E.164 normalizado)
export const numberFormatEnum = pgEnum('number_format', ['e164', 'e164_no_plus', 'national'])
export const trunkStatusEnum = pgEnum('trunk_status', ['active', 'inactive'])

export const trunks = pgTable(
    'trunks',
    {
        id: id(),
        // id inteiro do gateway no drouting do Kamailio (dr_gateways.gwid)
        gwId: serial('gw_id').notNull().unique(),
        name: citext('name').notNull().unique(),
        authType: trunkAuthTypeEnum('auth_type').notNull(),
        // destino das chamadas de saída (IP ou hostname da operadora)
        host: varchar('host', { length: 255 }).notNull(),
        port: integer('port').notNull().default(5060),
        transport: sipTransportEnum('transport').notNull().default('udp'),
        // IP de onde a operadora manda as chamadas de entrada (nulo = o próprio host, quando é IP)
        inboundAddress: inet('inbound_address'),
        numberFormat: numberFormatEnum('number_format').notNull().default('e164'),
        // prefixo técnico colado antes do número (algumas operadoras exigem)
        techPrefix: varchar('tech_prefix', { length: 16 }).notNull().default(''),
        // REGISTER: só o HA1 (md5 de usuário:realm:senha) fica no banco, nunca a senha (ADR-0002, módulo uac)
        username: varchar('username', { length: 128 }),
        authRealm: varchar('auth_realm', { length: 255 }),
        ha1: text('ha1'),
        status: trunkStatusEnum('status').notNull().default('active'),
        ...timestamps(),
    },
    (table) => [
        check('trunks_port_range', sql`${table.port} between 1 and 65535`),
        check(
            'trunks_register_credentials',
            sql`${table.authType} = 'ip' or (${table.username} is not null and ${table.authRealm} is not null and ${table.ha1} is not null)`,
        ),
    ],
)

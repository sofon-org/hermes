-- Contrato entre a API e o Kamailio (ADR-0002): o Kamailio nunca lê as tabelas de domínio, só estas views, no formato que
-- cada módulo espera. Ele carrega tudo em memória e a API manda recarregar via RPC. Mudou uma view? Confira o kamailio.cfg.

-- Versões que cada módulo confere no boot (valores do schema oficial do Kamailio 6.0, chave = nome da view).
CREATE TABLE IF NOT EXISTS version (
    table_name VARCHAR(32) PRIMARY KEY,
    table_version INTEGER NOT NULL DEFAULT 0
);
--> statement-breakpoint
INSERT INTO version (table_name, table_version) VALUES
    ('version', 1),
    ('kam_domain', 2),
    ('kam_domain_attrs', 1),
    ('kam_address', 6),
    ('kam_dialplan', 2),
    ('kam_dr_gateways', 3),
    ('kam_dr_rules', 3),
    ('kam_dr_gw_lists', 1),
    ('kam_dr_groups', 2),
    ('kam_ht_tenant', 2),
    ('kam_ht_acct', 2),
    ('kam_ht_did', 2),
    ('kam_uacreg', 5)
ON CONFLICT (table_name) DO UPDATE SET table_version = EXCLUDED.table_version;
--> statement-breakpoint

-- domain: um domínio SIP por tenant (did = id do tenant). Tenant bloqueado continua aqui para responder 403, não 404.
CREATE VIEW kam_domain AS
SELECT row_number() OVER (ORDER BY t.id)::int AS id,
       t.sip_domain::varchar(64) AS domain,
       t.id::varchar(64) AS did,
       t.updated_at::timestamp AS last_modified
FROM tenants t;
--> statement-breakpoint
CREATE VIEW kam_domain_attrs AS
SELECT NULL::int AS id, NULL::varchar(64) AS did, NULL::varchar(32) AS name, NULL::int AS type,
       NULL::varchar(255) AS value, NULL::timestamp AS last_modified
WHERE false;
--> statement-breakpoint

-- permissions: grupo 1 = IPs das contas com autenticação por IP (tag = id da conta), grupo 2 = IPs de entrada das
-- operadoras (tag = id do tronco; o host entra quando é um IP literal).
CREATE VIEW kam_address AS
SELECT row_number() OVER (ORDER BY grp, tag, ip_addr)::int AS id, grp, ip_addr, mask, port, tag
FROM (
    SELECT 1 AS grp, host(a.address)::varchar(50) AS ip_addr, masklen(a.address) AS mask, 0::smallint AS port,
           s.id::varchar(64) AS tag
    FROM sip_account_addresses a
    JOIN sip_accounts s ON s.id = a.sip_account_id
    WHERE s.auth_type = 'ip'
    UNION ALL
    SELECT 2, host(src)::varchar(50), masklen(src), 0::smallint, id::varchar(64)
    FROM (
        SELECT tr.id, COALESCE(tr.inbound_address,
               CASE WHEN tr.host ~ '^[0-9]{1,3}(\.[0-9]{1,3}){3}$' THEN tr.host::inet END) AS src
        FROM trunks tr
        WHERE tr.status = 'active'
    ) src_trunks
    WHERE src IS NOT NULL
) addresses;
--> statement-breakpoint

-- dialplan dpid 2 = destinos bloqueados (match = bloqueia). Internacional (tudo que não começa com 55) é bloqueado
-- por padrão, os prefixos de blocked_destinations completam a lista.
CREATE VIEW kam_dialplan AS
SELECT 0 AS id, 2 AS dpid, 0 AS pr, 1 AS match_op, '^(?!55)'::varchar(64) AS match_exp, 0 AS match_len,
       ''::varchar(64) AS subst_exp, ''::varchar(256) AS repl_exp, 'international'::varchar(64) AS attrs
UNION ALL
SELECT row_number() OVER (ORDER BY b.prefix)::int, 2, 1, 1, ('^' || b.prefix)::varchar(64), 0, ''::varchar(64),
       ''::varchar(256), 'blocked'::varchar(64)
FROM blocked_destinations b;
--> statement-breakpoint

-- drouting: gateway = tronco ativo. A reescrita do número sai daqui: `strip` tira o 55 no formato nacional e
-- `pri_prefix` cola o prefixo técnico (ou o "+" do E.164). attrs leva o id do tronco para o CDR.
CREATE VIEW kam_dr_gateways AS
SELECT tr.gw_id AS gwid,
       0 AS type,
       (tr.host || ':' || tr.port || CASE WHEN tr.transport = 'tcp' THEN ';transport=tcp' ELSE '' END)::varchar(128) AS address,
       CASE WHEN tr.number_format = 'national' THEN 2 ELSE 0 END AS strip,
       (tr.tech_prefix || CASE WHEN tr.number_format = 'e164' THEN '+' ELSE '' END)::varchar(64) AS pri_prefix,
       ('trunk=' || tr.id)::varchar(255) AS attrs,
       tr.name::varchar(128) AS description
FROM trunks tr
WHERE tr.status = 'active';
--> statement-breakpoint
-- lista de gateways = grupo de tronco, na ordem de failover (só troncos ativos)
CREATE VIEW kam_dr_gw_lists AS
SELECT g.list_id AS id,
       string_agg(tr.gw_id::text, ',' ORDER BY m.position)::varchar(255) AS gwlist,
       g.name::varchar(128) AS description
FROM trunk_groups g
JOIN trunk_group_members m ON m.trunk_group_id = g.id
JOIN trunks tr ON tr.id = m.trunk_id AND tr.status = 'active'
GROUP BY g.list_id, g.name;
--> statement-breakpoint
-- regra = rota de saída; groupid = plano de rotas. Grupo de tronco sem tronco ativo some da lista e a rota fica sem saída.
CREATE VIEW kam_dr_rules AS
SELECT row_number() OVER (ORDER BY r.id)::int AS ruleid,
       p.dr_group_id::varchar(255) AS groupid,
       r.prefix::varchar(64) AS prefix,
       ''::varchar(255) AS timerec,
       r.priority AS priority,
       ''::varchar(64) AS routeid,
       ('#' || g.list_id)::varchar(255) AS gwlist,
       r.name::varchar(128) AS description
FROM outbound_routes r
JOIN route_plans p ON p.id = r.route_plan_id
JOIN trunk_groups g ON g.id = r.trunk_group_id;
--> statement-breakpoint
-- o grupo vem sempre do script (plano da conta), então a tabela de grupos por usuário fica vazia
CREATE VIEW kam_dr_groups AS
SELECT NULL::int AS id, NULL::varchar(64) AS username, NULL::varchar(128) AS domain, NULL::int AS groupid,
       NULL::varchar(128) AS description
WHERE false;
--> statement-breakpoint

-- uac: REGISTER nas operadoras que exigem (só HA1, sem senha em claro).
CREATE VIEW kam_uacreg AS
SELECT tr.gw_id AS id,
       tr.id::varchar(64) AS l_uuid,
       tr.username::varchar(64) AS l_username,
       tr.host::varchar(64) AS l_domain,
       tr.username::varchar(64) AS r_username,
       tr.host::varchar(64) AS r_domain,
       tr.auth_realm::varchar(64) AS realm,
       tr.username::varchar(64) AS auth_username,
       ''::varchar(64) AS auth_password,
       tr.ha1::varchar(128) AS auth_ha1,
       ('sip:' || tr.host || ':' || tr.port || CASE WHEN tr.transport = 'tcp' THEN ';transport=tcp' ELSE '' END)::varchar(255) AS auth_proxy,
       300 AS expires,
       0 AS flags,
       0 AS reg_delay,
       ''::varchar(255) AS contact_addr,
       ''::varchar(128) AS socket
FROM trunks tr
WHERE tr.auth_type = 'register' AND tr.status = 'active';
--> statement-breakpoint

-- htable: formato fixo do módulo (key_name, key_type, value_type, key_value, expires); value_type 0 = texto.
-- tenant: "<id>::status|maxin|maxout"
CREATE VIEW kam_ht_tenant AS
SELECT row_number() OVER ()::int AS id, key_name::varchar(256), 0 AS key_type, 0 AS value_type,
       key_value::varchar(512), 0 AS expires
FROM (
    SELECT t.id || '::status' AS key_name, t.status::text AS key_value FROM tenants t
    UNION ALL SELECT t.id || '::maxin', t.max_inbound::text FROM tenants t
    UNION ALL SELECT t.id || '::maxout', t.max_outbound::text FROM tenants t
) kv;
--> statement-breakpoint
-- acct: índice "usuário@domínio" -> id da conta, e "<id>::campo" com o que a chamada precisa. dr = grupo do drouting
-- efetivo (plano da conta ou o do tenant); cid = número do DID padrão.
CREATE VIEW kam_ht_acct AS
WITH acct AS (
    SELECT s.*, t.sip_domain, COALESCE(sp.dr_group_id, tp.dr_group_id) AS dr_group, d.number AS cid
    FROM sip_accounts s
    JOIN tenants t ON t.id = s.tenant_id
    JOIN route_plans tp ON tp.id = t.route_plan_id
    LEFT JOIN route_plans sp ON sp.id = s.route_plan_id
    LEFT JOIN dids d ON d.id = s.caller_id_did_id
)
SELECT row_number() OVER ()::int AS id, key_name::varchar(256), 0 AS key_type, 0 AS value_type,
       key_value::varchar(512), 0 AS expires
FROM (
    SELECT lower(username || '@' || sip_domain) AS key_name, id AS key_value FROM acct
    UNION ALL SELECT id || '::tenant', tenant_id FROM acct
    UNION ALL SELECT id || '::user', username::text FROM acct
    UNION ALL SELECT id || '::domain', sip_domain::text FROM acct
    UNION ALL SELECT id || '::ha1', ha1 FROM acct WHERE ha1 IS NOT NULL AND auth_type = 'digest'
    UNION ALL SELECT id || '::status', status::text FROM acct
    UNION ALL SELECT id || '::maxin', max_inbound::text FROM acct WHERE max_inbound IS NOT NULL
    UNION ALL SELECT id || '::maxout', max_outbound::text FROM acct WHERE max_outbound IS NOT NULL
    UNION ALL SELECT id || '::area', area_code FROM acct
    UNION ALL SELECT id || '::cid', cid FROM acct WHERE cid IS NOT NULL
    UNION ALL SELECT id || '::extcid', CASE WHEN allow_external_caller_id THEN '1' ELSE '0' END FROM acct
    UNION ALL SELECT id || '::dr', dr_group::text FROM acct
) kv;
--> statement-breakpoint
-- did: "<número>::campo". dest = usuário@domínio (conta) ou ip:porta; owner = gwid do tronco dono.
CREATE VIEW kam_ht_did AS
WITH did AS (
    SELECT d.*, s.username, t.sip_domain, tr.gw_id
    FROM dids d
    JOIN tenants t ON t.id = d.tenant_id
    JOIN trunks tr ON tr.id = d.trunk_id
    LEFT JOIN sip_accounts s ON s.id = d.destination_sip_account_id
)
SELECT row_number() OVER ()::int AS id, key_name::varchar(256), 0 AS key_type, 0 AS value_type,
       key_value::varchar(512), 0 AS expires
FROM (
    SELECT number || '::tenant' AS key_name, tenant_id AS key_value FROM did
    UNION ALL SELECT number || '::type', destination_type::text FROM did
    UNION ALL SELECT number || '::account', destination_sip_account_id FROM did WHERE destination_sip_account_id IS NOT NULL
    UNION ALL SELECT number || '::dest',
           CASE WHEN destination_type = 'sip_account' THEN lower(username || '@' || sip_domain)
                ELSE host(destination_address) || ':' || COALESCE(destination_port, 5060) END
    FROM did WHERE destination_type = 'ip' OR username IS NOT NULL
    UNION ALL SELECT number || '::owner', gw_id::text FROM did
) kv;

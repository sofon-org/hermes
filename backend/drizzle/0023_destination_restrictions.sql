-- ADR-0025: restrição de destino por tenant e conta, e chave de internacional por tenant. Quem já existe não muda
-- (internacional continua bloqueado, nenhum prefixo extra).
-- Prefixos: E.164 sem "+", de 1 a 15 dígitos, no máximo 20 por dono (a view junta tudo num regex de até 512 caracteres).
ALTER TABLE tenants
    ADD COLUMN allow_international BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN blocked_prefixes TEXT[] NOT NULL DEFAULT '{}',
    ADD CONSTRAINT tenants_blocked_prefixes CHECK (
        cardinality(blocked_prefixes) <= 20
        AND array_to_string(blocked_prefixes, ',') ~ '^([0-9]{1,15}(,[0-9]{1,15})*)?$'
    );
--> statement-breakpoint
ALTER TABLE sip_accounts
    ADD COLUMN blocked_prefixes TEXT[] NOT NULL DEFAULT '{}',
    ADD CONSTRAINT sip_accounts_blocked_prefixes CHECK (
        cardinality(blocked_prefixes) <= 20
        AND array_to_string(blocked_prefixes, ',') ~ '^([0-9]{1,15}(,[0-9]{1,15})*)?$'
    );
--> statement-breakpoint

-- dialplan: dpid 2 = prefixos cadastrados (sempre valem), dpid 3 = internacional (tudo que não começa com 55), que só
-- bloqueia o tenant sem a chave de internacional.
CREATE OR REPLACE VIEW kam_dialplan AS
SELECT 0 AS id, 3 AS dpid, 0 AS pr, 1 AS match_op, '^(?!55)'::varchar(64) AS match_exp, 0 AS match_len,
       ''::varchar(64) AS subst_exp, ''::varchar(256) AS repl_exp, 'international'::varchar(64) AS attrs
UNION ALL
SELECT row_number() OVER (ORDER BY b.prefix)::int, 2, 1, 1, ('^' || b.prefix)::varchar(64), 0, ''::varchar(64),
       ''::varchar(256), 'blocked'::varchar(64)
FROM blocked_destinations b;
--> statement-breakpoint

-- tenant: "<id>::status|maxin|maxout|intl|blk". intl = 1 libera o internacional; blk = regex dos prefixos extras.
CREATE OR REPLACE VIEW kam_ht_tenant AS
SELECT row_number() OVER ()::int AS id, key_name::varchar(256), 0 AS key_type, 0 AS value_type,
       key_value::varchar(512), 0 AS expires
FROM (
    SELECT t.id || '::status' AS key_name, t.status::text AS key_value FROM tenants t
    UNION ALL SELECT t.id || '::maxin', t.max_inbound::text FROM tenants t
    UNION ALL SELECT t.id || '::maxout', t.max_outbound::text FROM tenants t
    UNION ALL SELECT t.id || '::intl', CASE WHEN t.allow_international THEN '1' ELSE '0' END FROM tenants t
    UNION ALL SELECT t.id || '::blk', '^(' || array_to_string(t.blocked_prefixes, '|') || ')'
        FROM tenants t WHERE cardinality(t.blocked_prefixes) > 0
) kv;
--> statement-breakpoint

CREATE OR REPLACE VIEW kam_ht_acct AS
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
    UNION ALL SELECT id || '::blk', '^(' || array_to_string(blocked_prefixes, '|') || ')'
        FROM acct WHERE cardinality(blocked_prefixes) > 0
) kv;

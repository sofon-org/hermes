-- ADR-0026 (fatia 3): teto de minutos de saída por dia no tenant e na conta (vazio = sem teto) e o contador do Kamailio
-- recarregado do CDR no boot. Quem já existe não muda (sem teto).
ALTER TABLE tenants
    ADD COLUMN max_daily_minutes INTEGER,
    ADD CONSTRAINT tenants_daily_minutes_positive CHECK (max_daily_minutes IS NULL OR max_daily_minutes > 0);
--> statement-breakpoint
ALTER TABLE sip_accounts
    ADD COLUMN max_daily_minutes INTEGER,
    ADD CONSTRAINT sip_accounts_daily_minutes_positive CHECK (max_daily_minutes IS NULL OR max_daily_minutes > 0);
--> statement-breakpoint
INSERT INTO version (table_name, table_version) VALUES ('kam_ht_usage', 2)
ON CONFLICT (table_name) DO UPDATE SET table_version = EXCLUDED.table_version;
--> statement-breakpoint

-- tenant: acrescenta maxmin (teto, só quando definido) e tzoff (deslocamento do fuso do tenant em segundos, para o
-- Kamailio achar o dia local sem biblioteca de fuso; recarregado a cada reload, então segue mudança de horário de verão)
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
    UNION ALL SELECT t.id || '::cps', t.max_cps::text FROM tenants t
    UNION ALL SELECT t.id || '::cpm', t.max_calls_per_minute::text FROM tenants t WHERE t.max_calls_per_minute IS NOT NULL
    UNION ALL SELECT t.id || '::maxmin', t.max_daily_minutes::text FROM tenants t WHERE t.max_daily_minutes IS NOT NULL
    UNION ALL SELECT t.id || '::tzoff',
        extract(epoch FROM (now() AT TIME ZONE t.timezone) - (now() AT TIME ZONE 'UTC'))::bigint::text FROM tenants t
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
    UNION ALL SELECT id || '::cps', max_cps::text FROM acct WHERE max_cps IS NOT NULL
    UNION ALL SELECT id || '::cpm', max_calls_per_minute::text FROM acct WHERE max_calls_per_minute IS NOT NULL
    UNION ALL SELECT id || '::maxmin', max_daily_minutes::text FROM acct WHERE max_daily_minutes IS NOT NULL
) kv;
--> statement-breakpoint

-- usage: segundos de saída atendida de HOJE (dia local do tenant) por tenant ("t<id>::<dia>") e conta ("a<id>::<dia>"),
-- somados do CDR. <dia> = (epoch + deslocamento do fuso) / 86400, a mesma conta que o Kamailio faz. Carregada só no boot do
-- Kamailio (fora da lista de reload, senão a recarga apagaria as reservas das chamadas em curso).
CREATE OR REPLACE VIEW kam_ht_usage AS
WITH day AS (
    SELECT t.id AS tenant_id,
           (extract(epoch FROM now())::bigint
               + extract(epoch FROM (now() AT TIME ZONE t.timezone) - (now() AT TIME ZONE 'UTC'))::bigint) / 86400 AS day_idx,
           date_trunc('day', now() AT TIME ZONE t.timezone) AT TIME ZONE t.timezone AS day_start
    FROM tenants t
), used AS (
    SELECT c.tenant_id, c.sip_account_id, sum(c.duration)::bigint AS seconds
    FROM cdrs c
    JOIN day d ON d.tenant_id = c.tenant_id
    WHERE c.direction = 'outbound' AND c.duration > 0 AND c.started_at >= d.day_start
    GROUP BY c.tenant_id, c.sip_account_id
)
SELECT row_number() OVER ()::int AS id, key_name::varchar(256), 0 AS key_type, 0 AS value_type,
       key_value::varchar(512), 0 AS expires
FROM (
    SELECT 't' || u.tenant_id || '::' || d.day_idx AS key_name, sum(u.seconds)::text AS key_value
    FROM used u JOIN day d ON d.tenant_id = u.tenant_id
    GROUP BY u.tenant_id, d.day_idx
    UNION ALL
    SELECT 'a' || u.sip_account_id || '::' || d.day_idx, u.seconds::text
    FROM used u JOIN day d ON d.tenant_id = u.tenant_id
    WHERE u.sip_account_id IS NOT NULL
) kv;

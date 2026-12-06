-- ADR-0026 (fatia 2): CPS e limite por minuto por tenant e conta, motivo de recusa no CDR e tipo do alerta de fraude.
-- Quem já existe vem com os padrões: CPS 10 no tenant, limite por minuto vazio (só alerta), conta herdando o tenant.
ALTER TABLE tenants
    ADD COLUMN max_cps INTEGER NOT NULL DEFAULT 10,
    ADD COLUMN max_calls_per_minute INTEGER,
    ADD CONSTRAINT tenants_cps_positive CHECK (max_cps > 0),
    ADD CONSTRAINT tenants_calls_per_minute_positive CHECK (max_calls_per_minute IS NULL OR max_calls_per_minute > 0);
--> statement-breakpoint
ALTER TABLE sip_accounts
    ADD COLUMN max_cps INTEGER,
    ADD COLUMN max_calls_per_minute INTEGER,
    ADD CONSTRAINT sip_accounts_cps_positive CHECK (max_cps IS NULL OR max_cps > 0),
    ADD CONSTRAINT sip_accounts_calls_per_minute_positive CHECK (max_calls_per_minute IS NULL OR max_calls_per_minute > 0);
--> statement-breakpoint

-- CDR (particionado): coluna anulável sem default, só preenchida quando o Hermes recusa por regra própria.
ALTER TABLE cdrs
    ADD COLUMN block_reason TEXT,
    ADD CONSTRAINT cdrs_block_reason CHECK (block_reason IN ('destination', 'minutes_cap', 'rate_limit', 'cps'));
--> statement-breakpoint
CREATE INDEX cdrs_block_reason_idx ON cdrs (started_at DESC, sip_account_id) WHERE block_reason IS NOT NULL;
--> statement-breakpoint

-- Alerta de fraude: um por conta, tipo e janela (antes só havia o de volume).
ALTER TABLE fraud_alerts
    ADD COLUMN kind TEXT NOT NULL DEFAULT 'volume',
    ADD CONSTRAINT fraud_alerts_kind CHECK (kind IN ('volume', 'rate_limit', 'minutes_cap', 'destination'));
--> statement-breakpoint
DROP INDEX fraud_alerts_account_window_unique;
--> statement-breakpoint
CREATE UNIQUE INDEX fraud_alerts_account_kind_window_unique ON fraud_alerts (sip_account_id, kind, window_start);
--> statement-breakpoint

-- tenant: acrescenta cps (sempre) e cpm (limite por minuto, só quando definido)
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
) kv;

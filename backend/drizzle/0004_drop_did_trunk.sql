-- DID deixa de guardar a operadora (ADR-0008). A view kam_ht_did lia dids.trunk_id: cai antes e volta sem o "owner".
DROP VIEW kam_ht_did;
--> statement-breakpoint
ALTER TABLE "dids" DROP CONSTRAINT "dids_trunk_id_trunks_id_fk";
--> statement-breakpoint
DROP INDEX "dids_trunk_id_idx";
--> statement-breakpoint
ALTER TABLE "dids" DROP COLUMN "trunk_id";
--> statement-breakpoint
ALTER TABLE "outbound_routes" DROP COLUMN "prefer_did_owner";
--> statement-breakpoint
-- did: "<número>::campo". dest = usuário@domínio (conta) ou ip:porta.
CREATE VIEW kam_ht_did AS
WITH did AS (
    SELECT d.*, s.username, t.sip_domain
    FROM dids d
    JOIN tenants t ON t.id = d.tenant_id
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
) kv;

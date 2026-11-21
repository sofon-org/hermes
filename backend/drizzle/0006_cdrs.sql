-- CDR (ADR-0007): gravado pelo Kamailio no fim de cada chamada (atendida ou não), particionado por mês em started_at.
-- Fora do schema Drizzle de propósito (o drizzle-kit não sabe particionar): o tipo para consulta fica em src/db/external/cdrs.ts.
-- A partição default recebe o que cair fora das mensais, para nunca perder registro; o worker cria as mensais com antecedência.
CREATE TABLE cdrs (
    id BIGINT GENERATED ALWAYS AS IDENTITY,
    call_id TEXT NOT NULL,
    -- outbound = para operadora, inbound = vinda da operadora, internal = entre contas do mesmo tenant
    direction TEXT NOT NULL CHECK (direction IN ('outbound', 'inbound', 'internal')),
    tenant_id TEXT,
    sip_account_id TEXT,
    trunk_id TEXT,
    did TEXT,
    src TEXT,
    dst TEXT,
    started_at TIMESTAMPTZ(3) NOT NULL,
    answered_at TIMESTAMPTZ(3),
    ended_at TIMESTAMPTZ(3) NOT NULL,
    duration INTEGER NOT NULL DEFAULT 0,
    sip_code INTEGER NOT NULL,
    q850_cause INTEGER,
    PRIMARY KEY (id, started_at)
) PARTITION BY RANGE (started_at);
--> statement-breakpoint
CREATE TABLE cdrs_default PARTITION OF cdrs DEFAULT;
--> statement-breakpoint
CREATE INDEX cdrs_tenant_started_idx ON cdrs (tenant_id, started_at DESC);
--> statement-breakpoint
CREATE INDEX cdrs_account_started_idx ON cdrs (sip_account_id, started_at DESC);
--> statement-breakpoint
CREATE INDEX cdrs_trunk_started_idx ON cdrs (trunk_id, started_at DESC);
--> statement-breakpoint
CREATE INDEX cdrs_started_idx ON cdrs (started_at DESC);
--> statement-breakpoint
-- partição mensal idempotente (usada pelo job de retenção); 'cdrs_YYYY_MM'
CREATE OR REPLACE FUNCTION cdrs_ensure_partition(month_start DATE) RETURNS VOID AS $$
DECLARE
    first_day DATE := date_trunc('month', month_start)::date;
    name TEXT := 'cdrs_' || to_char(first_day, 'YYYY_MM');
BEGIN
    IF to_regclass(name) IS NULL THEN
        EXECUTE format('CREATE TABLE %I PARTITION OF cdrs FOR VALUES FROM (%L) TO (%L)',
            name, first_day, (first_day + INTERVAL '1 month')::date);
    END IF;
END;
$$ LANGUAGE plpgsql;
--> statement-breakpoint
SELECT cdrs_ensure_partition((date_trunc('month', now()) + make_interval(months => m))::date) FROM generate_series(0, 2) AS m;

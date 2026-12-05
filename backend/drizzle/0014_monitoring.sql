CREATE TYPE "public"."monitor_entity" AS ENUM('trunk', 'extension');--> statement-breakpoint
CREATE TYPE "public"."monitor_state_value" AS ENUM('up', 'down', 'online', 'offline');--> statement-breakpoint
CREATE TABLE "monitor_events" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"entity_type" "monitor_entity" NOT NULL,
	"entity_id" text NOT NULL,
	"name" text NOT NULL,
	"tenant_id" text,
	"state" "monitor_state_value" NOT NULL,
	"at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"previous_seconds" integer,
	"detail" text
);
--> statement-breakpoint
CREATE TABLE "monitor_state" (
	"entity_type" "monitor_entity" NOT NULL,
	"entity_id" text NOT NULL,
	"state" "monitor_state_value" NOT NULL,
	"since" timestamp (3) with time zone NOT NULL,
	"checked_at" timestamp (3) with time zone NOT NULL,
	"detail" text,
	CONSTRAINT "monitor_state_entity_type_entity_id_pk" PRIMARY KEY("entity_type","entity_id")
);
--> statement-breakpoint
CREATE INDEX "monitor_events_at_idx" ON "monitor_events" USING btree ("at");--> statement-breakpoint
CREATE INDEX "monitor_events_entity_idx" ON "monitor_events" USING btree ("entity_type","entity_id");--> statement-breakpoint
-- Sonda de troncos (módulo dispatcher do Kamailio): cada tronco ativo vira um conjunto de um destino, pingado com OPTIONS.
-- O dispatcher não roteia nada aqui, só mede: o estado (ativo ou inativo) é lido pelo RPC dispatcher.list.
INSERT INTO version (table_name, table_version) VALUES ('kam_dispatcher', 4)
ON CONFLICT (table_name) DO UPDATE SET table_version = EXCLUDED.table_version;
--> statement-breakpoint
CREATE VIEW kam_dispatcher AS
SELECT tr.gw_id AS id,
       tr.gw_id AS setid,
       ('sip:' || tr.host || ':' || tr.port || CASE WHEN tr.transport = 'tcp' THEN ';transport=tcp' ELSE '' END)::varchar(192) AS destination,
       0 AS flags,
       0 AS priority,
       ('trunk=' || tr.id)::varchar(128) AS attrs,
       tr.name::varchar(64) AS description
FROM trunks tr
WHERE tr.status = 'active';

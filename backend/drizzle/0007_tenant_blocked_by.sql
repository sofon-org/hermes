CREATE TYPE "public"."tenant_block_source" AS ENUM('manual', 'ixc');--> statement-breakpoint
ALTER TABLE "tenants" ADD COLUMN "blocked_by" "tenant_block_source";--> statement-breakpoint
-- tenants já bloqueados foram bloqueados pelo painel: viram manual (a sincronização do IXC não os reativa)
UPDATE "tenants" SET "blocked_by" = 'manual' WHERE "status" = 'blocked';--> statement-breakpoint
ALTER TABLE "tenants" ADD CONSTRAINT "tenants_blocked_by" CHECK (("tenants"."status" = 'blocked' and "tenants"."blocked_by" is not null) or ("tenants"."status" = 'active' and "tenants"."blocked_by" is null));

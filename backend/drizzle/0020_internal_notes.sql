-- Observação interna da equipe do provedor (só super_admin lê e escreve).
ALTER TABLE "tenants" ADD COLUMN "internal_note" text;
ALTER TABLE "dids" ADD COLUMN "internal_note" text;
ALTER TABLE "users" ADD COLUMN "internal_note" text;
ALTER TABLE "sip_accounts" ADD COLUMN "internal_note" text;

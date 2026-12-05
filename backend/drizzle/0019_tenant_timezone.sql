-- Fuso horário por empresa (nome IANA). Só afeta a exibição; os horários continuam guardados em UTC.
ALTER TABLE "tenants" ADD COLUMN "timezone" text NOT NULL DEFAULT 'America/Sao_Paulo';

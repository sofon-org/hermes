-- Configurações globais do servidor (chave e valor), preenchidas pelo bootstrap.
CREATE TABLE "system_settings" (
    "key" text PRIMARY KEY,
    "value" text NOT NULL,
    "created_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
    "updated_at" timestamp (3) with time zone DEFAULT now() NOT NULL
);

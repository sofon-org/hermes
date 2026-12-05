-- Escopo do usuário comum: DIDs e contas SIP que ele enxerga (lista de permissão, ADR-0016).
CREATE TABLE "user_dids" (
	"user_id" text NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
	"did_id" text NOT NULL REFERENCES "dids"("id") ON DELETE CASCADE,
	CONSTRAINT "user_dids_user_id_did_id_pk" PRIMARY KEY("user_id","did_id")
);
--> statement-breakpoint
CREATE INDEX "user_dids_did_id_idx" ON "user_dids" ("did_id");
--> statement-breakpoint
CREATE TABLE "user_sip_accounts" (
	"user_id" text NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
	"sip_account_id" text NOT NULL REFERENCES "sip_accounts"("id") ON DELETE CASCADE,
	CONSTRAINT "user_sip_accounts_user_id_sip_account_id_pk" PRIMARY KEY("user_id","sip_account_id")
);
--> statement-breakpoint
CREATE INDEX "user_sip_accounts_sip_account_id_idx" ON "user_sip_accounts" ("sip_account_id");

CREATE TABLE "fraud_alerts" (
	"id" text PRIMARY KEY NOT NULL,
	"tenant_id" text NOT NULL,
	"sip_account_id" text NOT NULL,
	"calls_per_minute" integer NOT NULL,
	"window_start" timestamp (3) with time zone NOT NULL,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "fraud_alerts" ADD CONSTRAINT "fraud_alerts_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fraud_alerts" ADD CONSTRAINT "fraud_alerts_sip_account_id_sip_accounts_id_fk" FOREIGN KEY ("sip_account_id") REFERENCES "public"."sip_accounts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "fraud_alerts_account_window_unique" ON "fraud_alerts" USING btree ("sip_account_id","window_start");--> statement-breakpoint
CREATE INDEX "fraud_alerts_tenant_id_idx" ON "fraud_alerts" USING btree ("tenant_id");--> statement-breakpoint
CREATE INDEX "fraud_alerts_created_at_idx" ON "fraud_alerts" USING btree ("created_at");
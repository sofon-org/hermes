CREATE TYPE "public"."trunk_group_ordering" AS ENUM('manual', 'lowest_cost');--> statement-breakpoint
CREATE TABLE "trunk_rates" (
	"id" text PRIMARY KEY NOT NULL,
	"trunk_id" text NOT NULL,
	"prefix" varchar(32) NOT NULL,
	"cost_per_minute" numeric(12, 6) NOT NULL,
	"increment_seconds" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "trunk_rates_prefix_digits" CHECK ("trunk_rates"."prefix" ~ '^[0-9]+$'),
	CONSTRAINT "trunk_rates_cost_non_negative" CHECK ("trunk_rates"."cost_per_minute" >= 0),
	CONSTRAINT "trunk_rates_increment_range" CHECK ("trunk_rates"."increment_seconds" between 1 and 3600)
);
--> statement-breakpoint
ALTER TABLE "trunk_groups" ADD COLUMN "ordering" "trunk_group_ordering" DEFAULT 'manual' NOT NULL;--> statement-breakpoint
ALTER TABLE "trunk_rates" ADD CONSTRAINT "trunk_rates_trunk_id_trunks_id_fk" FOREIGN KEY ("trunk_id") REFERENCES "public"."trunks"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "trunk_rates_trunk_prefix_unique" ON "trunk_rates" USING btree ("trunk_id","prefix");
CREATE TYPE "public"."did_destination_type" AS ENUM('sip_account', 'ip');--> statement-breakpoint
CREATE TYPE "public"."sip_account_auth_type" AS ENUM('digest', 'ip');--> statement-breakpoint
CREATE TYPE "public"."sip_account_status" AS ENUM('active', 'blocked');--> statement-breakpoint
CREATE TYPE "public"."tenant_status" AS ENUM('active', 'blocked');--> statement-breakpoint
CREATE TYPE "public"."number_format" AS ENUM('e164', 'e164_no_plus', 'national');--> statement-breakpoint
CREATE TYPE "public"."sip_transport" AS ENUM('udp', 'tcp');--> statement-breakpoint
CREATE TYPE "public"."trunk_auth_type" AS ENUM('ip', 'register');--> statement-breakpoint
CREATE TYPE "public"."trunk_status" AS ENUM('active', 'inactive');--> statement-breakpoint
CREATE TYPE "public"."user_role" AS ENUM('super_admin', 'admin', 'user');--> statement-breakpoint
CREATE TYPE "public"."user_status" AS ENUM('active', 'blocked', 'inactive');--> statement-breakpoint
CREATE TABLE "blocked_destinations" (
	"id" text PRIMARY KEY NOT NULL,
	"prefix" varchar(32) NOT NULL,
	"description" varchar(255) NOT NULL,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "blocked_destinations_prefix_unique" UNIQUE("prefix"),
	CONSTRAINT "blocked_destinations_prefix_digits" CHECK ("blocked_destinations"."prefix" ~ '^[0-9]+$')
);
--> statement-breakpoint
CREATE TABLE "dids" (
	"id" text PRIMARY KEY NOT NULL,
	"number" varchar(16) NOT NULL,
	"tenant_id" text NOT NULL,
	"trunk_id" text NOT NULL,
	"destination_type" "did_destination_type" NOT NULL,
	"destination_sip_account_id" text,
	"destination_address" "inet",
	"destination_port" integer,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "dids_number_unique" UNIQUE("number"),
	CONSTRAINT "dids_number_e164" CHECK ("dids"."number" ~ '^[1-9][0-9]{7,14}$'),
	CONSTRAINT "dids_destination" CHECK (("dids"."destination_type" = 'sip_account' and "dids"."destination_sip_account_id" is not null and "dids"."destination_address" is null) or ("dids"."destination_type" = 'ip' and "dids"."destination_address" is not null))
);
--> statement-breakpoint
CREATE TABLE "outbound_routes" (
	"id" text PRIMARY KEY NOT NULL,
	"route_plan_id" text NOT NULL,
	"name" varchar(255) NOT NULL,
	"prefix" varchar(32) NOT NULL,
	"trunk_group_id" text NOT NULL,
	"priority" integer DEFAULT 0 NOT NULL,
	"prefer_did_owner" boolean DEFAULT false NOT NULL,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "outbound_routes_prefix_digits" CHECK ("outbound_routes"."prefix" ~ '^[0-9]*$')
);
--> statement-breakpoint
CREATE TABLE "route_plans" (
	"id" text PRIMARY KEY NOT NULL,
	"dr_group_id" serial NOT NULL,
	"name" "citext" NOT NULL,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "route_plans_dr_group_id_unique" UNIQUE("dr_group_id"),
	CONSTRAINT "route_plans_name_unique" UNIQUE("name")
);
--> statement-breakpoint
CREATE TABLE "sip_account_addresses" (
	"id" text PRIMARY KEY NOT NULL,
	"sip_account_id" text NOT NULL,
	"address" "inet" NOT NULL,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "sip_account_addresses_address_unique" UNIQUE("address")
);
--> statement-breakpoint
CREATE TABLE "sip_accounts" (
	"id" text PRIMARY KEY NOT NULL,
	"tenant_id" text NOT NULL,
	"username" "citext" NOT NULL,
	"auth_type" "sip_account_auth_type" DEFAULT 'digest' NOT NULL,
	"ha1" text,
	"status" "sip_account_status" DEFAULT 'active' NOT NULL,
	"max_inbound" integer,
	"max_outbound" integer,
	"area_code" varchar(2) NOT NULL,
	"caller_id_did_id" text,
	"allow_external_caller_id" boolean DEFAULT false NOT NULL,
	"route_plan_id" text,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "sip_accounts_area_code" CHECK ("sip_accounts"."area_code" ~ '^[1-9][0-9]$'),
	CONSTRAINT "sip_accounts_digest_ha1" CHECK ("sip_accounts"."auth_type" = 'ip' or "sip_accounts"."ha1" is not null),
	CONSTRAINT "sip_accounts_channels_positive" CHECK (coalesce("sip_accounts"."max_inbound", 0) >= 0 and coalesce("sip_accounts"."max_outbound", 0) >= 0)
);
--> statement-breakpoint
CREATE TABLE "tenants" (
	"id" text PRIMARY KEY NOT NULL,
	"name" varchar(255) NOT NULL,
	"ixc_contract_id" bigint,
	"sip_domain" "citext" NOT NULL,
	"status" "tenant_status" DEFAULT 'active' NOT NULL,
	"max_inbound" integer DEFAULT 10 NOT NULL,
	"max_outbound" integer DEFAULT 10 NOT NULL,
	"route_plan_id" text NOT NULL,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "tenants_ixc_contract_id_unique" UNIQUE("ixc_contract_id"),
	CONSTRAINT "tenants_sip_domain_unique" UNIQUE("sip_domain"),
	CONSTRAINT "tenants_channels_positive" CHECK ("tenants"."max_inbound" >= 0 and "tenants"."max_outbound" >= 0)
);
--> statement-breakpoint
CREATE TABLE "trunk_group_members" (
	"trunk_group_id" text NOT NULL,
	"trunk_id" text NOT NULL,
	"position" integer NOT NULL,
	CONSTRAINT "trunk_group_members_trunk_group_id_trunk_id_pk" PRIMARY KEY("trunk_group_id","trunk_id")
);
--> statement-breakpoint
CREATE TABLE "trunk_groups" (
	"id" text PRIMARY KEY NOT NULL,
	"list_id" serial NOT NULL,
	"name" "citext" NOT NULL,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "trunk_groups_list_id_unique" UNIQUE("list_id"),
	CONSTRAINT "trunk_groups_name_unique" UNIQUE("name")
);
--> statement-breakpoint
CREATE TABLE "trunks" (
	"id" text PRIMARY KEY NOT NULL,
	"gw_id" serial NOT NULL,
	"name" "citext" NOT NULL,
	"auth_type" "trunk_auth_type" NOT NULL,
	"host" varchar(255) NOT NULL,
	"port" integer DEFAULT 5060 NOT NULL,
	"transport" "sip_transport" DEFAULT 'udp' NOT NULL,
	"inbound_address" "inet",
	"number_format" "number_format" DEFAULT 'e164' NOT NULL,
	"tech_prefix" varchar(16) DEFAULT '' NOT NULL,
	"username" varchar(128),
	"auth_realm" varchar(255),
	"ha1" text,
	"status" "trunk_status" DEFAULT 'active' NOT NULL,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "trunks_gw_id_unique" UNIQUE("gw_id"),
	CONSTRAINT "trunks_name_unique" UNIQUE("name"),
	CONSTRAINT "trunks_port_range" CHECK ("trunks"."port" between 1 and 65535),
	CONSTRAINT "trunks_register_credentials" CHECK ("trunks"."auth_type" = 'ip' or ("trunks"."username" is not null and "trunks"."auth_realm" is not null and "trunks"."ha1" is not null))
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" text PRIMARY KEY NOT NULL,
	"tenant_id" text,
	"email" "citext" NOT NULL,
	"name" varchar(255) NOT NULL,
	"password" text NOT NULL,
	"role" "user_role" DEFAULT 'user' NOT NULL,
	"status" "user_status" DEFAULT 'active' NOT NULL,
	"last_login_at" timestamp (3) with time zone,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "users_email_unique" UNIQUE("email"),
	CONSTRAINT "users_role_tenant" CHECK (("users"."role" = 'super_admin' and "users"."tenant_id" is null) or ("users"."role" <> 'super_admin' and "users"."tenant_id" is not null))
);
--> statement-breakpoint
ALTER TABLE "dids" ADD CONSTRAINT "dids_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dids" ADD CONSTRAINT "dids_trunk_id_trunks_id_fk" FOREIGN KEY ("trunk_id") REFERENCES "public"."trunks"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dids" ADD CONSTRAINT "dids_destination_sip_account_id_sip_accounts_id_fk" FOREIGN KEY ("destination_sip_account_id") REFERENCES "public"."sip_accounts"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "outbound_routes" ADD CONSTRAINT "outbound_routes_route_plan_id_route_plans_id_fk" FOREIGN KEY ("route_plan_id") REFERENCES "public"."route_plans"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "outbound_routes" ADD CONSTRAINT "outbound_routes_trunk_group_id_trunk_groups_id_fk" FOREIGN KEY ("trunk_group_id") REFERENCES "public"."trunk_groups"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sip_account_addresses" ADD CONSTRAINT "sip_account_addresses_sip_account_id_sip_accounts_id_fk" FOREIGN KEY ("sip_account_id") REFERENCES "public"."sip_accounts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sip_accounts" ADD CONSTRAINT "sip_accounts_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sip_accounts" ADD CONSTRAINT "sip_accounts_caller_id_did_id_dids_id_fk" FOREIGN KEY ("caller_id_did_id") REFERENCES "public"."dids"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sip_accounts" ADD CONSTRAINT "sip_accounts_route_plan_id_route_plans_id_fk" FOREIGN KEY ("route_plan_id") REFERENCES "public"."route_plans"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tenants" ADD CONSTRAINT "tenants_route_plan_id_route_plans_id_fk" FOREIGN KEY ("route_plan_id") REFERENCES "public"."route_plans"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "trunk_group_members" ADD CONSTRAINT "trunk_group_members_trunk_group_id_trunk_groups_id_fk" FOREIGN KEY ("trunk_group_id") REFERENCES "public"."trunk_groups"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "trunk_group_members" ADD CONSTRAINT "trunk_group_members_trunk_id_trunks_id_fk" FOREIGN KEY ("trunk_id") REFERENCES "public"."trunks"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "dids_tenant_id_idx" ON "dids" USING btree ("tenant_id");--> statement-breakpoint
CREATE INDEX "dids_trunk_id_idx" ON "dids" USING btree ("trunk_id");--> statement-breakpoint
CREATE INDEX "dids_destination_sip_account_id_idx" ON "dids" USING btree ("destination_sip_account_id");--> statement-breakpoint
CREATE INDEX "outbound_routes_route_plan_id_idx" ON "outbound_routes" USING btree ("route_plan_id");--> statement-breakpoint
CREATE INDEX "outbound_routes_trunk_group_id_idx" ON "outbound_routes" USING btree ("trunk_group_id");--> statement-breakpoint
CREATE UNIQUE INDEX "outbound_routes_plan_prefix_priority_unique" ON "outbound_routes" USING btree ("route_plan_id","prefix","priority");--> statement-breakpoint
CREATE INDEX "sip_account_addresses_sip_account_id_idx" ON "sip_account_addresses" USING btree ("sip_account_id");--> statement-breakpoint
CREATE UNIQUE INDEX "sip_accounts_tenant_username_unique" ON "sip_accounts" USING btree ("tenant_id","username");--> statement-breakpoint
CREATE INDEX "sip_accounts_caller_id_did_id_idx" ON "sip_accounts" USING btree ("caller_id_did_id");--> statement-breakpoint
CREATE INDEX "sip_accounts_route_plan_id_idx" ON "sip_accounts" USING btree ("route_plan_id");--> statement-breakpoint
CREATE INDEX "tenants_route_plan_id_idx" ON "tenants" USING btree ("route_plan_id");--> statement-breakpoint
CREATE UNIQUE INDEX "trunk_group_members_position_unique" ON "trunk_group_members" USING btree ("trunk_group_id","position");--> statement-breakpoint
CREATE INDEX "trunk_group_members_trunk_id_idx" ON "trunk_group_members" USING btree ("trunk_id");--> statement-breakpoint
CREATE INDEX "users_tenant_id_idx" ON "users" USING btree ("tenant_id");
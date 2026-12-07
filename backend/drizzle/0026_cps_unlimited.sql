-- CPS do tenant: 0 passa a significar sem teto
ALTER TABLE "tenants" DROP CONSTRAINT "tenants_cps_positive";
ALTER TABLE "tenants" ADD CONSTRAINT "tenants_cps_positive" CHECK ("max_cps" >= 0);

-- Dono do sistema: o super_admin do primeiro acesso. Só existe um e nenhum outro usuário mexe nele.
ALTER TABLE "users" ADD COLUMN "is_owner" boolean DEFAULT false NOT NULL;
--> statement-breakpoint
-- bancos que já tinham usuários: o super_admin mais antigo vira o dono
UPDATE "users" SET "is_owner" = true
WHERE "id" = (SELECT "id" FROM "users" WHERE "role" = 'super_admin' ORDER BY "created_at", "id" LIMIT 1);
--> statement-breakpoint
CREATE UNIQUE INDEX "users_single_owner" ON "users" USING btree ("is_owner") WHERE "is_owner";
--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_owner_super_admin" CHECK (NOT "is_owner" OR "role" = 'super_admin');

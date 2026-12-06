-- Usuário Postgres do Kamailio: só lê as views kam_* e a tabela version, e só insere no CDR. Nada de tabela de domínio.
-- Rodar uma vez (como dono do banco), trocando a senha, e usar no KAMAILIO_DB_URL:
--   psql "$DATABASE_URL" -v kamailio_password="'SENHA'" -f deploy/kamailio-role.sql
-- Migration nova que cria view kam_* precisa repetir o GRANT SELECT dela (ou rodar este arquivo de novo).
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'kamailio') THEN
        CREATE ROLE kamailio LOGIN;
    END IF;
END
$$;
ALTER ROLE kamailio PASSWORD :kamailio_password;

GRANT CONNECT ON DATABASE hermes TO kamailio;
GRANT USAGE ON SCHEMA public TO kamailio;
GRANT SELECT ON version TO kamailio;
GRANT SELECT ON
    kam_domain, kam_domain_attrs, kam_address, kam_dialplan, kam_dr_gateways, kam_dr_gw_lists, kam_dr_rules,
    kam_dr_groups, kam_dispatcher, kam_uacreg, kam_ht_tenant, kam_ht_acct, kam_ht_did, kam_ht_usage
TO kamailio;
-- a view kam_dispatcher lê o estado dos troncos de monitor_state
GRANT SELECT ON monitor_state TO kamailio;
GRANT INSERT ON cdrs TO kamailio;

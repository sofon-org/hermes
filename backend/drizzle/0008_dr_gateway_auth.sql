-- attrs do gateway passam a levar usuário (au), realm (re) e HA1 (ha1) dos troncos com REGISTER: o Kamailio responde ao 401/407 que a
-- operadora manda no INVITE (uac_auth). Limite: attrs tem 255 caracteres, então usuário + realm somam até uns 150; usuário
-- ou realm com ';' ou '=' quebram o parse. Só mudou a expressão de attrs, então CREATE OR REPLACE basta (sem DROP VIEW).
CREATE OR REPLACE VIEW kam_dr_gateways AS
SELECT tr.gw_id AS gwid,
       0 AS type,
       (tr.host || ':' || tr.port || CASE WHEN tr.transport = 'tcp' THEN ';transport=tcp' ELSE '' END)::varchar(128) AS address,
       CASE WHEN tr.number_format = 'national' THEN 2 ELSE 0 END AS strip,
       (tr.tech_prefix || CASE WHEN tr.number_format = 'e164' THEN '+' ELSE '' END)::varchar(64) AS pri_prefix,
       ('trunk=' || tr.id || ';fmt=' || tr.number_format
        || CASE WHEN tr.auth_type = 'register' THEN ';au=' || tr.username || ';re=' || tr.auth_realm || ';ha1=' || tr.ha1 ELSE '' END)::varchar(255) AS attrs,
       tr.name::varchar(128) AS description
FROM trunks tr
WHERE tr.status = 'active';

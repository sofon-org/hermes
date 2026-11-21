-- attrs do gateway passam a levar o formato do número (fmt): o Kamailio formata o CallerID por tronco no failover.
CREATE OR REPLACE VIEW kam_dr_gateways AS
SELECT tr.gw_id AS gwid,
       0 AS type,
       (tr.host || ':' || tr.port || CASE WHEN tr.transport = 'tcp' THEN ';transport=tcp' ELSE '' END)::varchar(128) AS address,
       CASE WHEN tr.number_format = 'national' THEN 2 ELSE 0 END AS strip,
       (tr.tech_prefix || CASE WHEN tr.number_format = 'e164' THEN '+' ELSE '' END)::varchar(64) AS pri_prefix,
       ('trunk=' || tr.id || ';fmt=' || tr.number_format)::varchar(255) AS attrs,
       tr.name::varchar(128) AS description
FROM trunks tr
WHERE tr.status = 'active';

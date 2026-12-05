-- O dispatcher zera o estado dos destinos a cada reload (a cada edição de tronco e no reload completo de 5 min), o que
-- faria um tronco caído parecer "no ar" até a próxima sonda. A view passa a entregar flags = 1 (inativo) quando o
-- monitoramento tem o tronco como caído: o reload preserva a queda e só a sonda real (OPTIONS respondido) a desfaz.
CREATE OR REPLACE VIEW kam_dispatcher AS
SELECT tr.gw_id AS id,
       tr.gw_id AS setid,
       ('sip:' || tr.host || ':' || tr.port || CASE WHEN tr.transport = 'tcp' THEN ';transport=tcp' ELSE '' END)::varchar(192) AS destination,
       CASE WHEN ms.state = 'down' THEN 1 ELSE 0 END AS flags,
       0 AS priority,
       ('trunk=' || tr.id)::varchar(128) AS attrs,
       tr.name::varchar(64) AS description
FROM trunks tr
LEFT JOIN monitor_state ms ON ms.entity_type = 'trunk' AND ms.entity_id = tr.id
WHERE tr.status = 'active';

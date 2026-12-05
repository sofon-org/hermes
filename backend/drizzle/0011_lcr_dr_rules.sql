-- LCR por custo: kam_dr_rules passa a expandir as rotas cujo grupo de tronco está em `lowest_cost`.
-- Só mudou a definição da view (mesmas colunas e tipos), então CREATE OR REPLACE basta, sem DROP VIEW.
--
-- Por rota (prefixo P, grupo G):
--   1. regra base, no prefixo P. Grupo `manual`: '#list_id', como sempre. Grupo `lowest_cost`: gwlist inline (ids dos
--      gateways separados por vírgula, o drouting tenta na ordem dada, sort_order 0) ordenada pelo custo da tarifa que cobre
--      P (prefixo de tarifa mais longo que é prefixo de P); tronco sem tarifa vai ao fim, na ordem manual do grupo.
--      Sem nenhuma tarifa a ordem sai igual à manual, então é o fallback.
--   2. só em `lowest_cost`: uma regra por prefixo de tarifa Q MAIS LONGO que P (de qualquer tronco ativo do grupo), com a
--      lista de todos os troncos ativos ordenada pelo custo da tarifa de cada tronco que cobre Q. O drouting escolhe a
--      regra de prefixo mais longo, então o destino cai na regra do Q certo; a prioridade da rota vai junto.
--   Q some se outra rota do mesmo plano, mais específica que P, cobre Q (essa rota vence e não pode ser sombreada).
-- ruleid: row_number sobre (rota, base primeiro, prefixo). O drouting só precisa dele único dentro de um carregamento.
CREATE OR REPLACE VIEW kam_dr_rules AS
WITH base AS (
    SELECT r.id AS route_id, r.route_plan_id, p.dr_group_id, r.prefix, r.priority, r.name,
           g.id AS group_id, g.list_id, g.ordering
    FROM outbound_routes r
    JOIN route_plans p ON p.id = r.route_plan_id
    JOIN trunk_groups g ON g.id = r.trunk_group_id
),
members AS (
    SELECT m.trunk_group_id, m.trunk_id, m.position, tr.gw_id
    FROM trunk_group_members m
    JOIN trunks tr ON tr.id = m.trunk_id AND tr.status = 'active'
),
targets AS (
    SELECT b.*, b.prefix AS dest_prefix, 0 AS kind
    FROM base b
    UNION ALL
    SELECT b.*, q.prefix, 1
    FROM base b
    CROSS JOIN LATERAL (
        SELECT DISTINCT tr.prefix
        FROM members m
        JOIN trunk_rates tr ON tr.trunk_id = m.trunk_id
        WHERE m.trunk_group_id = b.group_id
          AND length(tr.prefix) > length(b.prefix)
          AND left(tr.prefix, length(b.prefix)) = b.prefix
    ) q
    WHERE b.ordering = 'lowest_cost'
      AND NOT EXISTS (
          SELECT 1 FROM base o
          WHERE o.route_plan_id = b.route_plan_id
            AND o.route_id <> b.route_id
            AND length(o.prefix) > length(b.prefix)
            AND left(q.prefix, length(o.prefix)) = o.prefix
      )
),
lists AS (
    SELECT t.*,
           CASE WHEN t.ordering = 'manual' THEN '#' || t.list_id
                ELSE (
                    SELECT string_agg(m.gw_id::text, ',' ORDER BY (c.cost IS NULL), c.cost, m.position)
                    FROM members m
                    LEFT JOIN LATERAL (
                        -- tarifa do tronco que cobre o destino: prefixo mais longo, por lookup no índice único
                        SELECT tr.cost_per_minute AS cost
                        FROM trunk_rates tr
                        WHERE tr.trunk_id = m.trunk_id
                          AND tr.prefix = ANY (ARRAY(
                              SELECT left(t.dest_prefix, n) FROM generate_series(1, length(t.dest_prefix)) AS n))
                        ORDER BY length(tr.prefix) DESC
                        LIMIT 1
                    ) c ON true
                    WHERE m.trunk_group_id = t.group_id
                )
           END AS gwlist
    FROM targets t
)
SELECT row_number() OVER (ORDER BY l.route_id, l.kind, l.dest_prefix)::int AS ruleid,
       l.dr_group_id::varchar(255) AS groupid,
       l.dest_prefix::varchar(64) AS prefix,
       ''::varchar(255) AS timerec,
       l.priority AS priority,
       ''::varchar(64) AS routeid,
       l.gwlist::varchar(255) AS gwlist,
       l.name::varchar(128) AS description
FROM lists l
-- grupo `lowest_cost` sem tronco ativo não gera regra (o `manual` continua como antes: '#id' sem lista some no carregamento)
WHERE l.gwlist IS NOT NULL;

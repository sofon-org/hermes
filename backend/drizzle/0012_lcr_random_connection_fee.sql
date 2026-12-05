ALTER TYPE "public"."trunk_group_ordering" ADD VALUE 'random';--> statement-breakpoint
ALTER TABLE "trunk_rates" ADD COLUMN "connection_fee" numeric(12, 6) DEFAULT '0' NOT NULL;--> statement-breakpoint
ALTER TABLE "trunk_rates" ADD COLUMN "min_seconds" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "trunk_rates" ADD CONSTRAINT "trunk_rates_connection_fee_non_negative" CHECK ("trunk_rates"."connection_fee" >= 0);--> statement-breakpoint
ALTER TABLE "trunk_rates" ADD CONSTRAINT "trunk_rates_min_seconds_range" CHECK ("trunk_rates"."min_seconds" between 0 and 3600);
--> statement-breakpoint
-- Ordenação `random` e sort_order 2 no drouting (kamailio.cfg). Com sort_order 2 cada grupo do gwlist (separado por ';')
-- vira UM destino sorteado por chamada, então as listas manual e lowest_cost passam a usar ';' (um tronco por grupo, a ordem
-- dada é mantida) e a lista random repete todos os troncos em N grupos. O enum novo só é usado por cast para texto:
-- o ADD VALUE acima roda na mesma transação e o valor novo ainda não pode ser usado como literal do enum.
CREATE OR REPLACE VIEW kam_dr_gw_lists AS
SELECT g.list_id AS id,
       string_agg(tr.gw_id::text, ';' ORDER BY m.position)::varchar(255) AS gwlist,
       g.name::varchar(128) AS description
FROM trunk_groups g
JOIN trunk_group_members m ON m.trunk_group_id = g.id
JOIN trunks tr ON tr.id = m.trunk_id AND tr.status = 'active'
GROUP BY g.list_id, g.name;
--> statement-breakpoint
-- gwlist passa de 255 para 1024 (a lista random cresce com o quadrado dos troncos): muda o tipo, então recria a view
DROP VIEW kam_dr_rules;
--> statement-breakpoint
CREATE VIEW kam_dr_rules AS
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
           CASE WHEN t.ordering::text = 'manual' THEN '#' || t.list_id
                WHEN t.ordering::text = 'random' THEN (
                    -- N grupos iguais com todos os troncos: o drouting (sort_order 2) sorteia um de cada grupo a cada chamada
                    -- e nunca repete o que já falhou, então a ordem de tentativa é um embaralhamento completo por chamada
                    SELECT array_to_string(array_fill(string_agg(m.gw_id::text, ',' ORDER BY m.position), ARRAY[count(*)::int]), ';')
                    FROM members m
                    WHERE m.trunk_group_id = t.group_id
                )
                ELSE (
                    SELECT string_agg(m.gw_id::text, ';' ORDER BY (c.cost IS NULL), c.cost, m.position)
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
       l.gwlist::varchar(1024) AS gwlist,
       l.name::varchar(128) AS description
FROM lists l
-- grupo `lowest_cost` sem tronco ativo não gera regra (o `manual` continua como antes: '#id' sem lista some no carregamento)
WHERE l.gwlist IS NOT NULL;

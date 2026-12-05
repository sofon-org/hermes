-- Índices do CDR medidos com 2 milhões de chamadas (30 dias):
--  * busca por trecho do número (LIKE '%x%' em origem, destino e DID): trigram GIN. Busca rara foi de 656 ms para 2,5 ms
--    (e cresce linear com o volume sem o índice). Trecho de 1 ou 2 dígitos não usa o índice (trigram pede 3).
--  * "só falhas" (answered_at nulo, o filtro mais usado de quem investiga): índice parcial, 390 ms para 0,2 ms.
-- Criados no pai particionado: toda partição mensal nova herda os índices.
CREATE EXTENSION IF NOT EXISTS pg_trgm;
--> statement-breakpoint
CREATE INDEX cdrs_src_trgm_idx ON cdrs USING gin (src gin_trgm_ops);
--> statement-breakpoint
CREATE INDEX cdrs_dst_trgm_idx ON cdrs USING gin (dst gin_trgm_ops);
--> statement-breakpoint
CREATE INDEX cdrs_did_trgm_idx ON cdrs USING gin (did gin_trgm_ops);
--> statement-breakpoint
CREATE INDEX cdrs_failed_started_idx ON cdrs (started_at DESC) WHERE answered_at IS NULL;

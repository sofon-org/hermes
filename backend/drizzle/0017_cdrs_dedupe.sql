-- Fila durável de CDR (ADR-0015): o Kamailio publica no RabbitMQ e o worker insere. O RabbitMQ entrega "ao menos uma vez",
-- então a mesma chamada pode chegar duas vezes (worker caiu depois do INSERT e antes do ack). Esta chave faz o INSERT do
-- worker ser idempotente (ON CONFLICT DO NOTHING). Criada no pai particionado: started_at já é a chave de partição.
-- Em tabela grande o índice demora e trava escrita: rode em horário calmo (a fila segura os CDRs enquanto isso).
CREATE UNIQUE INDEX cdrs_dedupe_idx ON cdrs (call_id, direction, started_at, ended_at);

-- IP de quem recusou a chamada (operadora no sentido de saída, telefone da conta SIP na entrada): separa "o problema é
-- do destino" de "o problema é meu". Gravado pelo Kamailio (kamailio.cfg, route CDR_WRITE); nulo em chamada atendida.
ALTER TABLE cdrs ADD COLUMN reject_ip TEXT;

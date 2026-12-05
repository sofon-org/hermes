# LCR por custo, ordenação do grupo e cobrança do tronco

O grupo de tronco ganha `ordering` com três modos: `manual` (ordem da lista, padrão), `lowest_cost` (LCR só de custo: ordem pela tarifa do destino, tronco sem tarifa no fim) e `random` (embaralha a cada chamada). A tarifa do tronco (`trunk_rates`) guarda custo por minuto, taxa de discagem (`connection_fee`), mínimo (`min_seconds`) e incremento (`increment_seconds`). Custo de chamada atendida: `taxa + max(duração, mínimo) arredondado para cima ao incremento / 60 * custo por minuto`; não atendida custa zero (30/6 = mínimo 30 s, incremento 6 s, como no MagnusBilling). Preço de venda, margem e bilhetagem seguem fora de escopo.

O custo do CDR é **estimado na leitura** (`estimatedCost` e `appliedRate`), só para saída atendida, pela tarifa de hoje: o CDR é gravado pelo Kamailio e não ganhou coluna de custo. Consequência: mudar a tarifa muda o custo de chamadas antigas; se for preciso congelar o custo, vira coluna do CDR numa decisão futura.

## Consequences

- `random` precisa do `sort_order 2` do drouting, que é global. Por isso todas as listas passaram a usar `;` entre grupos: `manual` e `lowest_cost` com um tronco por grupo (a ordem dada é mantida) e `random` com N grupos iguais contendo todos os troncos (sorteia um por grupo e nunca repete o que falhou). A view `kam_dr_rules` foi recriada com `gwlist` de 1024 caracteres (a lista random cresce com o quadrado dos troncos; o grupo aceita até 20).
- A migration 0012 usa `ALTER TYPE ... ADD VALUE`, e o Drizzle roda tudo numa transação: a view só pode comparar o enum novo por cast para texto.
- O `/etc/kamailio` do contêiner é um volume anônimo: depois de mudar o `kamailio.cfg` suba com `docker compose up -d --build -V kamailio`, senão o arquivo antigo continua valendo.
- Cobertura: `scripts/test-lcr.sh` (ordenação, random com distribuição, 30/6 com taxa, `appliedRate`) e testes unitários de custo, schema e import.

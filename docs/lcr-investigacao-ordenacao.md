# Investigação: LCR por custo não respeitava a ordem (relatório parcial)

Data: 2026-11-25. Feita por um agente em paralelo, parada a pedido do usuário. Retomar depois.

## Resumo

O LCR não tem defeito. A view `kam_dr_rules` (migration 0011) e o `drouting` respeitam a ordem do `gwlist` inline. Os 3 testes que falhavam no `scripts/test-lcr.sh` (de 12) vinham do ambiente de teste, não do código do Kamailio ou das migrations. Uma execução chegou a 12/12, mas com correções manuais no ambiente, então não vale como prova para um ambiente limpo.

## Hipóteses e evidências

- **O drouting ignora a ordem do gwlist (sort_order 0, pesos, `,` contra `;`): descartada.** A documentação diz que com `sort_order 0` todos os destinos são tentados na ordem dada. Com a regra `14,13` (viva primeiro) deu 0 failovers em 3 chamadas. Na ordem inversa (morta primeiro) deu 1 failover e 6 s de chamada.
- **O reload do drouting não chegava ao Kamailio: confirmada, é a causa dos 3 testes falhos.** Só a API estava de pé (`bun run --watch src/server.ts`). O worker (`src/worker.ts`), que consome a fila de reload, não rodava. A regra `5599|14,13` estava no banco, mas o Kamailio seguia com o drouting antigo e usava a regra manual `55 -> #1`, em que a operadora morta vem primeiro. Um `kamcmd drouting.reload` manual deu o comportamento certo. Os casos que esperavam 0 failovers falhavam e os que esperavam 1 passavam por acaso. Confiança alta (reproduzido e revertido).
- **O cleanup do `test-lcr.sh` deixava sobras: confirmado.** O Fastify responde `Body cannot be empty when content-type is set to 'application/json'` a todo DELETE do helper `api()`, que sempre manda `content-type: json`. Todos os DELETE falhavam em silêncio, inclusive o de tarifa no meio do teste.
- **Defeito fora do LCR, a conferir: DID `551130001000` sem tenant.** Está com `tenant_id` nulo (provavelmente estoque, ADR 0010). Quando o worker fez o reload completo, o htable perdeu `did::tenant` e `acct::cid`, e as chamadas de saída da conta 1001 passaram a dar 403 "Caller ID Required" (Q.850 21). Decidir se o dado de dev está certo ou se a conta deveria ter outro número de caller ID.

## Próximos passos

1. Subir a API e o worker juntos (`bun run dev`) antes de rodar `scripts/test-lcr.sh`, e registrar o requisito no cabeçalho do script.
2. Corrigir o dado de dev do DID `551130001000` e da conta 1001 (ou ver como o `acct::cid` deve nascer com DID em estoque).
3. Rodar `scripts/test-phase2.sh` e `scripts/test-trunk-auth.sh` com o worker de pé (não foram rodados nesta investigação).
4. Trocar o `sleep 5` do script por uma espera determinística do reload.
5. Do worker, o único erro visto foi "ongoing reload" no boot (lotes concorrentes do backlog da fila); a mensagem voltou à fila e foi reprocessada.

## Arquivos alterados

- Só `scripts/test-lcr.sh` (ainda não versionado): novo helper `del()` (curl `-X DELETE` sem `content-type`) usado nas 5 chamadas de DELETE. Não precisa reverter.
- `kamailio/` e migrations não foram alteradas.

## Estado deixado

- Banco: nenhum `lcr-*` (troncos, grupos, rotas) e `trunk_rates` vazia. Nenhuma conta SIP criada.
- Worker que o agente subiu foi encerrado; arquivos temporários com senha apagados; containers Docker intactos.
- Kamailio (só memória): o agente repôs à mão `did::tenant` do `551130001000` e `acct::cid` das contas `pndnltk49xib4zo7k4pn9njs` e `wmq182qiecmudkymrpew38iz`. Isso some no próximo reload do htable (reload completo do worker a cada 5 min, ou restart); depois disso as chamadas de saída da conta 1001 voltam a dar 403/21 até o DID ser reassociado a um tenant.

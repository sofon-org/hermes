# Proposta: formato de discagem, ajustes finos e LCR

Estado: **LCR, `random`, mínimo/incremento e taxa de discagem FEITOS (migrations 0010 a 0012, ADR 0011); o resto segue proposta**. Texto abaixo é o histórico da proposta. A etapa 1 (LCR por custo: tarifas por tronco, `ordering` no grupo, view `kam_dr_rules`, `estimatedCost` na leitura do CDR, sem coluna nova no CDR) foi construída **supondo que as recomendações valem** (o usuário não respondeu); as migrations 0010 e 0011 aguardam autorização e o ADR 0011 só se escreve após a confirmação. Todo o resto continua só proposta. Parte das respostas às 5 perguntas da entrevista (onde vale o formato, formatos prontos, ajustes finos, o que é LCR, como o LCR se encaixa nos grupos); cada decisão abaixo é a recomendação feita lá. Se o usuário confirmar, vira o ADR 0011 e o glossário muda (a linha "Rota" hoje recusa "dialplan" e "LCR").

## O que existe hoje

- A normalização do número discado para E.164 está fixa em `route[NORMALIZE]` no `kamailio/kamailio.cfg` (regras do Brasil, com o DDD da conta). Mudar exige editar o arquivo.
- O que é configurável é só o formato por tronco (`numberFormat`, `techPrefix`) e a rota (prefixo para grupo de tronco, com failover na ordem manual do grupo).
- Não existe custo por operadora, então não existe LCR.

## Decisões propostas

1. **Perfil de discagem por tenant**, com a opção de sobrescrever na conta SIP. O lado da operadora fica no tronco (regras próprias), independente do perfil.
2. **Formatos prontos:** só "Brasil" (o comportamento atual, byte a byte) e "Personalizado", que nasce como cópia do Brasil.
3. **Ajustes finos:** lista ordenada de regras simples ("se começa com X, tire N dígitos, acrescente Y, só se o tamanho for Z"), sem regex livre. Uma tela de simulador mostra como um número digitado sai pelo perfil e por cada tronco.
4. **LCR só de custo:** cada tronco tem uma tabela de custo por minuto por prefixo (importada por CSV). Sem preço de venda, margem nem bilhetagem. O CDR passa a guardar o custo estimado da chamada.
5. **Grupo de tronco ganha `ordering`:** `manual` (como é hoje, é o padrão) ou `lowest_cost`. Em `lowest_cost` a ordem de tentativa vem da tarifa do destino; troncos sem tarifa para o prefixo vão para o fim, na ordem manual. Sem round-robin, peso nem horário.

## Desenho técnico

**Banco (uma migration):**
- `trunk_rates(id, trunk_id, prefix, cost_per_minute numeric(12,6), increment_seconds int default 1, unique(trunk_id, prefix))`.
- `trunk_groups.ordering` enum `manual | lowest_cost`, padrão `manual`.
- `dial_profiles(id, name, preset)` e `dial_rules(id, profile_id, position, match_prefix, match_length, strip, prepend)`; `tenants.dial_profile_id` e `sip_accounts.dial_profile_id` anuláveis (nulo = herda; sem perfil = Brasil).
- `trunk_rewrite_rules(id, trunk_id, position, match_prefix, strip, prepend)`.
- `cdrs.estimated_cost numeric(12,4)` anulável.

**Kamailio:**
- LCR: a view `kam_dr_rules` passa a expandir, por rota com grupo `lowest_cost`, uma regra por prefixo de tarifa mais longo que o prefixo da rota, com `gwlist` inline (`id,id,id`) já ordenada por custo. O drouting respeita a ordem da lista no failover. A rota de prefixo curto continua valendo como fallback. Validar no Kamailio 6.0.4 que `gwlist` inline mantém a ordem.
- Discagem: `route[NORMALIZE]` passa a consultar o perfil do tenant (ou da conta) por `dialplan` (`dp_translate`, já em uso para destinos bloqueados) e cai no código atual quando não há perfil. As regras do tronco entram no `attrs` do gateway ou numa tabela do dialplan por tronco.
- Reload: novos alvos em `kamailio.targets.ts` (`dialplan`, `drouting`) disparados pelas escritas.

**API (backend):** CRUD de `trunk-rates` (com import CSV), `dial-profiles` e `dial-rules`, `trunk-rewrite-rules`; `POST /dial/simulate` (número, tenant, conta, tronco) devolvendo o número normalizado e o que cada tronco enviaria; campo `ordering` no grupo.

**Painel:** aba "Tarifas" no detalhe do tronco (tabela e import CSV), seletor de ordenação no grupo, tela "Discagem" com perfis, regras e o simulador.

## Ordem de entrega proposta

1. LCR (tarifa por tronco, `ordering` no grupo, view de regras, custo no CDR) com testes sipp novos: dois troncos de custo diferente, falha do mais barato cai no seguinte.
2. Perfil de discagem e regras do tronco com o simulador, mantendo o Brasil idêntico (regressão: `test-phase2.sh` e `test-phase4.sh` continuam passando sem mudança).
3. Telas do painel de cada etapa junto com a etapa.

## Cobrança e modos de ordenação (FEITO, migration 0012, ADR 0011)

- Feito: grupo de tronco com três modos, `manual`, `lowest_cost` e `random` (embaralha por chamada: `sort_order 2` global no drouting, listas com um tronco por grupo em manual e lowest_cost, e N grupos iguais com todos os troncos em random).
- Feito: tarifa com `connection_fee` (taxa por chamada atendida) e `min_seconds` (mínimo), além de `increment_seconds`. Fórmula: `taxa + max(duração, mínimo) subido ao incremento / 60 * custo por minuto`; 30/6 = mínimo 30, incremento 6. Não atendida = 0.
- Feito: `estimatedCost` do CDR com a fórmula nova e `appliedRate` (prefix, costPerMinute, connectionFee, minSeconds, incrementSeconds) para o painel detalhar. Venda ao cliente segue fora de escopo.
- Import CSV de tarifas: `prefixo;custo;incremento;minimo;taxa`, as duas últimas opcionais (o formato de 3 colunas continua valendo).

## Riscos e o que precisa de autorização

- Migrations em banco de dev (0010 a 0012, já autorizadas e aplicadas): o `backend/CLAUDE.md` proíbe `db:migrate` sem pedido explícito.
- Mexer em `kamailio.cfg` e nas views `kam_*` muda o contrato API e Kamailio: cada etapa roda as regressões antes de seguir.
- A normalização é caminho crítico de toda chamada de saída: o perfil "Brasil" precisa reproduzir exatamente o comportamento atual, inclusive emergência (19x) e destinos bloqueados.
- Fora de escopo agora: bilhetagem e preço de venda, tarifa por horário, distribuição de carga, outros países além do Brasil.

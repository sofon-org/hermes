# Plano: catálogo de destinos, plano de venda e margem

Decisões em `docs/adr/0013-destinos-plano-de-venda-e-custo-congelado.md`; termos novos em `CONTEXT.md`. Este documento é o plano de execução. Nada aqui está feito ainda.

## Objetivo

Hoje o Hermes só estima o **custo** que a operadora cobra (`trunk_rates`, ADR 0011), calculado na leitura do CDR. Falta saber **quanto cobrar da empresa** e **quanto sobra**. A meta é uma equipe que monta um plano de preços em minutos, sem digitar prefixo, e vê custo, venda e margem em cada chamada.

Fora de escopo (decidido): saldo, crédito pré-pago, fatura e bloqueio por falta de saldo. O financeiro é do IXC (ADR 0009); o Hermes entrega o consumo certo.

## Decisões fechadas

| Tema | Decisão |
|---|---|
| Fixo | Fixo é fixo: um tipo por DDD (fixo) e outro para móvel. Sem `BRF2` ao `BRF5` |
| Preço de venda | Entra agora |
| Plano | Por empresa (tenant); contas SIP herdam. Plano padrão para empresas novas. Plano por conta SIP fica como evolução |
| Faturar | Mostrar custo, venda e margem agora; fechar consumo mensal depois; nunca saldo nem fatura |
| CDR | Cada chamada de saída atendida guarda custo e venda do momento (muda o ADR 0011, que estimava na leitura) |
| Sem preço de venda | A chamada completa e fica marcada "sem preço"; bloquear destino é papel dos destinos bloqueados |

## Modelo

Três camadas, todas casadas pelo **prefixo mais específico** (a mesma regra do custo hoje):

1. **Destino** (`destinations`): catálogo de nomes. `prefix` único (E.164 sem `+`), `name`, `kind` (`landline`, `mobile`, `toll_free`, `special`, `international`), `country` (ISO2), `region` (UF) e `ddd` quando houver. Serve para nomear e agrupar; não tem preço.
2. **Tarifa de custo** (`trunk_rates`, já existe): o que a operadora cobra. Sem mudança de modelo.
3. **Plano de venda** (`sale_plans`) e **tarifa de venda** (`sale_rates`): `sale_plans(id, name, is_default)`; `sale_rates(plan_id, prefix, price_per_minute, connection_fee, min_seconds, increment_seconds)` com `(plan_id, prefix)` único. A tarifa liga ao prefixo, não ao destino, para o catálogo poder mudar sem quebrar preço. O nome na tela vem de juntar o prefixo da tarifa com o destino mais específico.

Ligações novas: `tenants.sale_plan_id` (vazio = plano padrão).

### CDR com valor congelado

`cdrs` (particionada) ganha: `cost_amount`, `sale_amount` (`numeric(12,6)`, nulos até serem calculados), `cost_prefix`, `sale_prefix`, `sale_plan_id`, `rated_at`. Um job do worker calcula, a cada minuto, as chamadas de saída atendidas com `rated_at` nulo, em lotes, de forma idempotente. Até lá a tela mostra o valor estimado (como hoje). Chamadas antigas podem ser recalculadas por um comando explícito, marcadas como estimadas.

Fórmula (igual à do custo, aplicada às duas pontas): `taxa + max(duração, mínimo) arredondado para cima ao incremento / 60 * preço por minuto`. Margem = venda menos custo.

## Pacotes prontos

Pacote = lista de destinos instalada com um clique, idempotente (prévia mostra quantos são novos e quantos já existem).

- **Brasil:** gerado por código, sem arquivo de 400 linhas. Para cada um dos 67 DDDs oficiais, dois destinos: fixo (`55DD` + `2` a `5`, um destino cobrindo os quatro prefixos) e móvel (`55DD9`). Nome legível: "Fixo SP (11)", "Móvel SP (11)". O nome do Magnus (`BRM-DDD11`) fica como apelido para importar planilhas de operadora.
- **Especiais:** `0800` e `0300` (no Magnus, `55800` e `55300`), e `+1` (EUA e Canadá).
- **Países:** lista de códigos de país com nome, instalada à parte, para internacional.

Conferência: o `Prefix_2026-12-04.csv` do Magnus entra no repo como referência. O gerador precisa produzir um subconjunto dele (o CSV tem DDDs que não existem, como 25, 26 e 29, porque o Magnus lista todos de 11 a 99). O teste falha se algum prefixo gerado não estiver no CSV.

## Telas

Menu "Tarifas" passa a ter três itens: **Custo** (a tela `/rates` de hoje, renomeada), **Planos de venda** e **Destinos**.

- **Destinos** (`/destinations`): busca por prefixo ou nome, filtro por tipo, UF e país; botão "Instalar pacote" com prévia; criar, editar e apagar à mão.
- **Planos de venda** (`/sale-plans`): lista com plano padrão marcado e quantas empresas usam cada um.
- **Criar plano**, assistente curto: nome; "a partir de" (copiar outro plano, ou custo de uma operadora ou grupo mais margem em %); prévia da tabela com a margem de cada linha; arredondamento. Nenhuma digitação de prefixo.
- **Detalhe do plano:** tabela com edição na linha, filtros por tipo e UF, seleção de várias linhas. Barra de ações em lote: aplicar margem %, definir preço, definir 30/6, reajustar %. Toda ação em lote mostra o antes e o depois e pede confirmação. Importar e exportar CSV (`prefixo;preço;incremento;minimo;taxa`, mesmo formato das tarifas de custo, com a prévia que já existe).
- **Empresa:** campo "Plano de venda" no formulário e no passo 1 do cadastro guiado, com o padrão já escolhido.
- **CDR:** colunas Custo, Venda e Margem; dica com os dois prefixos aplicados. Chamada sem preço de venda aparece marcada.
- **Consumo** (`/reports/usage`): por empresa e período, minutos, custo, venda e margem, com exportação CSV.

## Fases

Cada fase fecha com testes e pode ser entregue sozinha.

1. **Destinos.** Migration `destinations`; gerador e pacotes (Brasil, especiais, países); API (CRUD, busca, instalar pacote com prévia); tela de Destinos; nome do destino no CDR e nas tarifas de custo. Testes: gerador contra o CSV, idempotência do pacote, casamento do prefixo mais específico.
2. **Plano de venda.** Migrations `sale_plans`, `sale_rates`, `tenants.sale_plan_id`; plano padrão criado na migration; API (CRUD, criar por margem sobre custo, ações em lote com prévia, importar e exportar CSV); telas de Planos de venda e campo na empresa e no cadastro guiado. Testes: criação por margem, lote com prévia igual ao aplicado, plano padrão, empresa sem plano.
3. **Valor congelado e margem.** Colunas novas no `cdrs`; job do worker que calcula custo e venda; CDR e exportação com Custo, Venda e Margem; relatório de Consumo. Testes: cálculo 30/6 nas duas pontas, idempotência do job, mudar o plano não altera chamada já calculada, chamada sem preço. Rodar `scripts/test-lcr.sh` e uma carga para medir o job.
4. **Depois (não agora).** Fechamento mensal do consumo e envio ao IXC; plano por conta SIP; tarifa por horário.

## Riscos

- **Job de cálculo atrasado:** a tela precisa mostrar "calculando" sem erro. O limite de lote e o intervalo ficam em variável de ambiente.
- **Tabela de CDR grande:** as colunas novas entram na tabela particionada; confirmar o tempo da migration em volume real antes do deploy.
- **Preço sem custo, ou custo sem preço:** os dois casos aparecem em filtros do CDR, não travam a chamada.
- **Pacote do Brasil desatualizado:** novos DDDs são raros; o pacote é código versionado, atualizado por PR.

## Pontos em aberto

- Fonte dos nomes de país para o pacote internacional (lista ISO mais código de discagem).
- Se `0300` entra no pacote "Especiais" ou numa categoria à parte.
- Se o recálculo de CDRs antigos entra na fase 3 ou fica como comando manual.

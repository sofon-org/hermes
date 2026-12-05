# Destinos, plano de venda por empresa e custo congelado no CDR

Passam a existir três camadas ligadas pelo prefixo mais específico: **destino** (catálogo de nomes, sem preço), **tarifa de custo** (o que a operadora cobra, já existente) e **plano de venda** (o que cada empresa paga). A empresa (tenant) tem um plano de venda e as contas SIP herdam; empresas sem plano usam o padrão. Fixo é um tipo só por DDD, sem separar por primeiro dígito como o MagnusBilling faz (`BRF2` a `BRF5`).

O CDR de saída atendida passa a **guardar** `cost_amount` e `sale_amount` (e os prefixos aplicados), calculados por um job do worker pouco depois da chamada. Isto substitui a decisão do ADR 0011 de estimar o custo só na leitura: com plano de venda editável, mudar o preço reescreveria o histórico. Até o job rodar, a tela mostra o valor estimado.

O Hermes **não** fatura: sem saldo, crédito, fatura nem bloqueio por saldo. Mostra custo, venda e margem por chamada e por empresa e período, e entrega o consumo para o financeiro (IXC, ADR 0009).

## Consequences

- O catálogo do Brasil é gerado por código (67 DDDs, fixo e móvel), não guardado como arquivo de 400 linhas; o export do Magnus serve como referência de conferência.
- `sale_rates` casa por prefixo, não por destino: o catálogo pode mudar sem quebrar preço.
- Chamada sem preço de venda completa normalmente e fica marcada; bloquear destino continua sendo papel dos destinos bloqueados.
- O custo de chamadas antigas pode ser recalculado por comando explícito, marcado como estimado.
- A migration das colunas novas toca a tabela de CDR particionada: medir o tempo em volume antes do deploy.

# Rotas, grupos e tarifas

## Tronco e operadora

A **operadora** é a empresa de telecom que completa as chamadas de saída e entrega as de entrada. O **tronco** é a conexão com ela: como o Hermes autentica (por IP ou por registro) e como o número é reescrito para ela.

## Grupo de tronco

Uma lista ordenada de troncos. A chamada tenta o primeiro e passa ao próximo em caso de falha. A ordenação do grupo tem três modos:

| Modo              | Como ordena                                                                                                                                           |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `manual` (padrão) | Só a ordem da lista.                                                                                                                                  |
| `lowest_cost`     | Para cada rota que aponta para o grupo, a ordem vem da tarifa do destino, do mais barato ao mais caro. Tronco sem tarifa vai ao fim, na ordem manual. |
| `random`          | Os troncos ativos são embaralhados a cada chamada. Os que falham seguem como failover na ordem sorteada.                                              |

## Rota

Uma regra que associa um padrão de número de destino (fixo, móvel, 0800, internacional) a um grupo de tronco. Um plano de rotas reúne as rotas, e cada empresa usa um plano.

## Tarifa

O que um tronco cobra do provedor para um prefixo de destino (E.164 sem `+`):

- **Custo por minuto.**
- **Taxa de discagem:** valor fixo por chamada atendida.
- **Mínimo:** duração mínima cobrada, em segundos.
- **Incremento:** o bloco de cobrança, em segundos.

"30/6" significa mínimo de 30 segundos e incremento de 6 segundos. Vale o prefixo mais longo que casa com o destino. O custo de uma chamada atendida é:

```
taxa + max(duração, mínimo) arredondado para cima ao incremento / 60 * custo por minuto
```

Chamada não atendida custa zero. A tarifa é custo, não preço de venda.

Para começar, a tela de Tarifas oferece um modelo com todos os fixos e móveis do Brasil (XLSX e CSV, um prefixo `55DDD` para fixo e `55DDD9` para móvel por DDD). Os valores do modelo são só de exemplo: ajuste ao contrato da operadora antes de importar. A importação lê CSV (`prefixo;custo;incremento;minimo;taxa`); se editar o XLSX, salve como CSV.

## Custo estimado

O CDR devolve o custo estimado de cada chamada de saída atendida (`estimatedCost`), calculado na leitura pela tarifa de hoje do tronco que atendeu, e a tarifa usada (`appliedRate`). Não é uma coluna do CDR: muda se a tarifa mudar depois da chamada.

## Destinos bloqueados

Um padrão de número que nenhuma conta SIP pode discar por padrão, como internacional, 0300 e 0900.

## Destinos e plano de venda

- **Destino:** um item do catálogo de nomes de prefixos (por exemplo "Móvel SP (11)"). Só nomeia e agrupa, não tem preço.
- **Pacote de destinos:** uma lista pronta de destinos, instalada de uma vez. Instalar de novo não duplica.
- **Plano de venda:** o conjunto de preços que uma empresa paga por destino. Cada empresa tem um, e as novas recebem o padrão.
- **Margem:** venda menos custo de uma chamada atendida, guardada no CDR junto dos dois valores.

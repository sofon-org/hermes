# Limites de uso por tenant e conta (teto de minutos, CPS, limite por minuto) e motivo de recusa no CDR

O Hermes limitava canais simultâneos (ADR-0017), tinha um CPS único do servidor e um alerta de chamadas por minuto que só avisava. Passam a existir três limites configuráveis por tenant e por conta, no mesmo molde do limite de canais: o tenant é o teto e a conta é o sublimite (vazio = "Padrão do tenant", nunca passa do teto). O CDR passa a dizer por que o Hermes recusou a chamada.

## Decisões

- **Teto de minutos não é saldo.** O ADR-0013 diz que o Hermes não tem saldo, crédito nem bloqueio por saldo. O teto é uma trava antifraude em **minutos de saída por dia**, sem relação com preço: não depende do plano de venda nem do job de custo. É vazio por padrão (sem teto) no tenant e na conta. O dia corre à meia-noite no fuso do tenant (ADR-0020). Estourou: novas chamadas são recusadas até a virada, as em curso continuam e o `super_admin` pode liberar na hora, com confirmação. Não há teto separado para internacional.
- **A contagem reserva um minuto na partida.** Cada chamada nova soma 1 minuto de reserva na hora em que começa e o consumo real entra quando ela termina, trocando a reserva. Assim 100 canais abertos de uma vez não passam do teto antes de qualquer um desligar. Não se derruba chamada em curso (BYE no meio) nesta versão.
- **A fonte da verdade do consumo é o CDR.** O contador vive numa htable em memória do Kamailio. No boot e a cada reload, ele é recarregado de uma view `kam_*` com a soma do dia por conta e tenant (no fuso do tenant). As reservas em curso se perdem num restart (erro pequeno e aceito). Com o worker parado, os CDRs na fila (ADR-0015) ainda não somam, e o consumo recarregado fica menor que o real até o worker alcançar.
- **CPS por tenant e conta.** O padrão do tenant é **10** chamadas novas por segundo e vale para a soma das contas dele. A conta herda o valor como máximo e pode ter sublimite menor, nunca maior. Hoje cada conta tem 5 independentes (`MAX_CPS`): o tenant passa a ter um teto agregado. `MAX_CPS` vira só o valor de reserva, usado se o tenant ainda não estiver na htable. A checagem fica no `route[OUTBOUND]`, depois do destino bloqueado e já com o CDR aberto (é o que permite gravar `block_reason = cps`), então vale só para chamada de saída por operadora: chamada interna e emergência não passam por ela.
- **Limite por minuto, vazio por padrão.** O campo (tenant e conta) vem vazio: sem limite definido, passar do valor do servidor (`FRAUD_CALLS_PER_MINUTE`) só gera Alerta de fraude, como hoje. Com limite definido, a conta é recusada até o minuto virar, e o alerta continua. O contador `callrate` só conta chamada que passou (emergência fica de fora, e a recusa não o infla). É a única exceção a "todo mundo vem com valor concreto": preencher o número já significa recusar, e não se quer barrar discador legítimo logo depois do deploy.
- **Motivo de recusa no CDR.** O CDR guarda só `sip_code` e `q850_cause`. Entra a coluna `block_reason`, anulável e só preenchida em recusa por regra do Hermes: `destination`, `minutes_cap`, `rate_limit` ou `cps`. O código SIP segue a família: destino e teto são `403` com Q.850 21; limite por minuto e CPS são `503` com Q.850 34. A coluna evita inventar causa Q.850 para o nosso motivo interno e permite filtrar e contar.
- **Quais recusas geram Alerta de fraude.** Teto de minutos estourado (um por conta por dia) e limite por minuto que recusou (um por conta por minuto) sempre geram alerta. Destino bloqueado só gera alerta quando a conta passa de 5 tentativas bloqueadas num minuto (sinal de varredura de destinos). CPS não gera alerta (pico curto é comum em discador). `fraud_alerts` ganha o campo `kind` para o painel separar os tipos.
- **Quem já existe vem com os padrões:** CPS 10 no tenant, sem teto de minutos, limite por minuto vazio, e a conta herdando tudo (campo vazio). Quem edita é só a equipe do provedor na primeira versão (a mesma regra do ADR-0025).

## Considered Options

- **Teto em valor (R$):** descartado. Fica perto demais de saldo (contraria o ADR-0013) e depende do preço de venda e do job de custo, que roda depois da chamada.
- **Somar só quando a chamada termina:** descartado. Com muitos canais longos, o teto estoura antes de qualquer um desligar. A reserva de 1 minuto resolve sem derrubar chamada.
- **Persistir a htable em tabela (`dbtable`):** descartado. Criaria uma segunda fonte de verdade ao lado do CDR.
- **Diferenciar o motivo só por código SIP/Q.850:** descartado. Os códigos servem a operadora e ao telefone e se misturam com falha de rede e limite de canais.

## Consequences

- A migration do CDR (particionado) ganha a coluna anulável `block_reason`. Coluna anulável sem default é rápida no Postgres, mas confira o tempo em volume antes do deploy (ADR-0013).
- Mudou o nome de uma htable ou de uma chave no `kamailio.cfg`? Atualize as views `kam_*`, o `monitoring.infra.ts` (ADR-0018) e as chaves lidas pelo worker de alertas, e vice-versa.
- Mudar qualquer limite dispara reload (`routing.changed`); chamadas em curso mantêm o valor antigo.
- Baixar o limite do tenant abaixo de um sublimite já gravado deixa o sublimite sem efeito, como no ADR-0017.

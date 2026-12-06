# Hermes

Plataforma de SIP trunking para empresas clientes de um provedor: recebe e origina chamadas dessas empresas, roteia para as operadoras e registra cada chamada para relatório. Uso ilimitado, controlado só por limite de canais simultâneos. Não é um PABX.

## Language

### Clientes

**Tenant**:
Uma empresa cliente, correspondente a exatamente um contrato no IXC. Totalmente isolada das outras e com domínio SIP próprio.
_Avoid_: Cliente, empresa, contrato, conta, revenda

**Usuário do painel**:
Pessoa de um tenant que entra no portal. `admin` vê tudo do tenant e gerencia usuários; `user` vê só os DIDs e contas SIP atribuídos a ele (sem atribuição, nada) e só lê. Não é uma Conta SIP.
_Avoid_: Ramal, usuário SIP, operador

**Domínio SIP**:
O domínio exclusivo de um tenant (ex: `empresa.voip.<dominio>`), que dá escopo aos nomes das contas SIP. É só um texto cadastrado: o DNS (wildcard `*.voip.<dominio>` para o IP da VPS) é quem faz o telefone chegar no servidor. Não muda depois que o tenant tem contas.
_Avoid_: Realm, host

**Status do tenant**:
Ativo ou bloqueado. Tenant bloqueado não inicia nem recebe novas chamadas; chamadas em curso continuam. O bloqueio é manual (feito no painel) ou do IXC (contrato inadimplente); o do IXC se desfaz quando o contrato volta a valer, o manual não.
_Avoid_: Suspenso, inadimplente, desativado

**Conta SIP**:
Uma identidade de telefonia dentro de um tenant, autenticada por senha ou por IP, que origina e recebe chamadas.
_Avoid_: Ramal, usuário SIP, subscriber, linha

**Autenticação por IP**:
Forma de autenticar uma conta SIP pelo endereço de origem, sem senha, usada por PABX próprio do tenant com IP fixo.
_Avoid_: IP-auth, trusted IP

**DDD padrão**:
O DDD assumido quando uma conta SIP disca um número local sem DDD.

### Números

**DID**:
Um número público (E.164) de um tenant, que recebe chamadas de entrada vindas de qualquer operadora cadastrada.
_Avoid_: Número, linha, DDR

**DID em estoque**:
DID comprado e livre: sem tenant e sem destino. Chamada para ele recebe "número inexistente" (404/1), como um DID que não existe. Atribuir a um tenant escolhe o destino; devolver ao estoque apaga o destino e tira o número do CallerID padrão das contas.

**Destino do DID**:
Para onde vai a chamada de entrada de um DID: uma conta SIP ou um IP.
_Avoid_: Encaminhamento, forward

**CallerID**:
O número de origem apresentado numa chamada de saída. Precisa ser um DID do próprio tenant.
_Avoid_: ANI, A-number

**BINA aberta** (caller ID externo):
Conta SIP com permissão para apresentar qualquer número de origem (o do cliente final), lido de `P-Asserted-Identity`, `Remote-Party-ID` ou `From`. É por conta, não por tenant. "BINA" só vale neste sentido; para o número comum use CallerID.

**DID padrão**:
O DID que substitui o CallerID quando a conta SIP apresenta um número que não é do tenant.

**Normalização**:
A conversão de qualquer formato discado (0 + DDD, sem DDD, +55, código de operadora) para E.164.

**Número de emergência**:
Número curto de 3 dígitos de 190 a 199. Não passa pela normalização: sai como discado, nunca é destino bloqueado e não consome limite de canais. Uma conta com ramal 19x perde esse ramal.

### Roteamento

**Operadora**:
Uma empresa de telecom upstream que completa as chamadas de saída e entrega as chamadas de entrada.
_Avoid_: Carrier, provedor, fornecedor

**Tronco**:
A conexão com uma operadora: como autenticamos (por IP ou por registro) e como o número é reescrito para ela.
_Avoid_: Trunk, gateway, peer

**Grupo de tronco**:
Uma lista ordenada de troncos; a chamada tenta o primeiro e passa ao próximo em caso de falha.
_Avoid_: Trunk group, pool, rota

**Rota**:
Uma regra que associa um padrão de número de destino (fixo, móvel, 0800, internacional) a um grupo de tronco.
_Avoid_: Regra de discagem, dialplan
_Nota_: o LCR existe só como ordenação de grupo por custo (ver **Ordenação por custo**); continua sem ser uma rota nem um dialplan. Mudança feita na etapa 1 da proposta (`docs/proposta-discagem-lcr.md`), ADR 0011.

**Tarifa**:
O que um tronco cobra de nós para um prefixo de destino (E.164 sem "+"): custo por minuto, **taxa de discagem** (`connectionFee`, valor fixo por chamada atendida), **mínimo** (`minSeconds`, duração mínima cobrada) e **incremento** (`incrementSeconds`, bloco de cobrança). "30/6" = mínimo 30 s, incremento 6 s. Chamada atendida custa `taxa + max(duração, mínimo) arredondado para cima ao incremento / 60 * custo por minuto`; não atendida custa zero. Vale o prefixo mais longo que casa com o destino. É custo, não preço de venda: não há margem nem bilhetagem.
_Avoid_: Preço, rate, custo de venda

**Ordenação do grupo** (`ordering`):
Como o grupo de tronco ordena as tentativas de uma chamada. `manual` (padrão): só a ordem da lista. `lowest_cost` (ordenação por custo): para cada rota que aponta para o grupo, a ordem vem da tarifa do destino, do mais barato ao mais caro; tronco sem tarifa vai ao fim, na ordem manual. `random`: os troncos ativos são embaralhados a cada chamada (não a cada reload); os que falham seguem como failover na ordem sorteada.

**Custo estimado**:
Custo da chamada de saída atendida calculado na leitura do CDR (`estimatedCost`), pela tarifa de hoje do tronco que atendeu; o CDR devolve também `appliedRate`, a tarifa usada. Não é coluna do CDR: muda se a tarifa mudar depois da chamada.
_Avoid_: LCR (como nome de tela ou campo), roteamento por preço

**Destino bloqueado**:
Um padrão de número que uma conta SIP não pode discar. Vale em três níveis: global (internacional, 0300, 0900), tenant e conta SIP. Cada nível só restringe: o tenant e a conta acrescentam bloqueios, nunca desfazem o do nível acima. Quem libera o que o global bloqueia é a **liberação de internacional**, e só o dono do sistema ou um administrador do sistema a concede.
_Avoid_: Blacklist, prefixo proibido

**Liberação de internacional**:
Chave do tenant, desligada por padrão. Ligada, as contas do tenant podem discar para o exterior; desligada, o internacional é destino bloqueado. Vale para todos os países de uma vez e não existe por conta SIP (a conta só pode restringir, ver **Destino bloqueado**).

**Teto de minutos**:
O máximo de minutos de saída por dia, definido no tenant e opcionalmente na conta SIP (vazio = sem teto no tenant, "Padrão do tenant" na conta). O dia corre à meia-noite no fuso do tenant. Cada chamada nova reserva 1 minuto na hora em que começa e o consumo real entra quando ela termina. Estourou: as novas chamadas são recusadas até a virada do dia, as em curso continuam, e o dono do sistema ou um administrador do sistema pode liberar na hora. Não é saldo nem crédito: não depende de preço.
_Avoid_: Saldo, crédito, franquia

**Chamada interna**:
Chamada entre duas contas SIP do mesmo tenant que não passa por nenhuma operadora.
_Avoid_: Ramal a ramal, on-net

### Capacidade

**Limite de canais**:
O máximo de chamadas simultâneas, contado separadamente para entrada e saída, definido no tenant e opcionalmente na conta SIP. O do tenant é o teto da empresa; o da conta é um **sublimite** (vazio = "Padrão do tenant") que nunca passa do teto. Os dois valem juntos: a chamada só passa se couber nos dois. Ver ADR-0017.
_Avoid_: Canais, linhas simultâneas, concorrência

**CPS**:
O máximo de chamadas novas por segundo. Definido no tenant (padrão 10, vale para a soma das contas dele) e opcionalmente na conta SIP como sublimite que nunca passa do teto do tenant (vazio = "Padrão do tenant"). Excedeu: a chamada é recusada na hora.
_Avoid_: Taxa de chamadas, throughput

**Limite por minuto**:
O máximo de chamadas para operadora que uma conta SIP origina num minuto, definido no tenant e opcionalmente na conta. Vazio por padrão: sem limite definido, passar do valor do servidor só gera **Alerta de fraude**. Com limite definido, a conta também é recusada até o minuto virar.
_Avoid_: Rate limit, flood

**Alerta de fraude**:
O registro de que uma conta SIP passou do **limite por minuto** (ou do valor do servidor, quando não há limite definido). Sem limite definido só avisa; não bloqueia.
_Avoid_: Bloqueio, suspeita, alarme

**Motivo de recusa**:
Por que o Hermes recusou uma chamada por regra própria, e não por falha da operadora: `destination` (destino bloqueado), `minutes_cap` (teto de minutos), `rate_limit` (limite por minuto) ou `cps`. Fica no CDR da tentativa, em campo próprio, além do código SIP e da causa Q.850.
_Avoid_: Causa, motivo de falha (esses ficam para o que a operadora ou a rede devolveu)

### Chamadas

**CDR**:
O registro de uma chamada (origem, destino, tenant, conta SIP, tronco, duração, motivo de término), mantido por 2 anos.
_Avoid_: Bilhete, log de chamada, registro

**Fila de CDR**:
Fila durável do RabbitMQ (`cdr-insert`) onde o Kamailio deixa cada CDR e de onde o worker o grava no Postgres. Com o worker ou o banco fora, o CDR espera lá; se o próprio RabbitMQ falhar, o Kamailio grava direto no Postgres.
_Avoid_: Buffer, spool

**Motivo de falha**:
A razão pela qual uma chamada não completou, comunicada a quem ligou por código SIP e Q.850: conta offline, ocupado, DID inexistente, tenant bloqueado, limite de canais, destino bloqueado, operadoras falharam.
_Avoid_: Erro, cause code

**Tronco caído**:
Tronco ativo que não respondeu à sonda OPTIONS do Kamailio (`kam_dispatcher`, a cada 15 s). Diferente de "falhando", que é um tronco no ar com taxa de atendimento muito baixa. Não tira o tronco do roteamento: o failover por timeout segue valendo.
_Avoid_: Tronco offline, tronco inativo (inativo é status cadastral)

**Ramal offline**:
Conta SIP com senha sem contato registrado no Kamailio agora. Conta por IP não registra e não é monitorada.
_Avoid_: Ramal desconectado

**Primeiro acesso** (bootstrap):
Configuração inicial de um servidor sem nenhum usuário: tela `/setup` que cria o primeiro `super_admin`, o domínio SIP base e o plano de rotas inicial. Só existe enquanto não há usuários e, em produção, exige o `BOOTSTRAP_TOKEN`. Ver ADR-0021.
_Avoid_: Instalação, wizard, seed

**Dono do sistema** (`isOwner`):
O `super_admin` criado no primeiro acesso. Só existe um e nenhum outro usuário edita, bloqueia, apaga nem gera nova senha dele. Ver ADR-0024.
_Avoid_: Root, superusuário

**Administrador do sistema**:
`super_admin` que não é o dono: equipe interna, sem empresa, com as mesmas permissões do dono, menos mexer na conta dele. Criado pela aba Administradores em Usuários. Não confundir com `admin`, que administra uma empresa cliente.
_Avoid_: Admin (ambíguo com o admin da empresa)

**Código de erro**:
Identificador estável (`user.not_found`) que a API devolve com `params` e uma mensagem em inglês; o painel traduz pelo código. Catálogo em `backend/src/lib/error-codes.ts`. Ver ADR-0023.
_Avoid_: Mensagem de erro (o texto muda, o código não)

**Observação interna** (`internalNote`):
Texto livre (até 1000 caracteres) que a equipe do provedor anota em tenant, usuário, conta SIP ou DID. Só o `super_admin` lê e escreve: para a empresa cliente a API devolve sempre `null` e recusa (403) quem tentar enviar.
_Avoid_: Comentário, nota do cliente

**Fuso da empresa** (`timezone`):
Nome IANA do fuso de um tenant (padrão `America/Sao_Paulo`, sem horário de verão). Define como o painel mostra horários e como o período do filtro é lido; o banco e o CSV ficam em UTC. Ver ADR-0020.
_Avoid_: Timezone solto, horário de Brasília

**Backup do sistema**:
Arquivo `.hbk` com o banco inteiro (inclusive CDR), cifrado com a senha digitada na exportação. Só o `super_admin` gera e restaura, e a restauração só roda em sistema sem empresas. É a via pelo painel para migrar de servidor; não substitui o `pg_dump` diário do deploy. Ver ADR-0019.
_Avoid_: Dump, exportação de configuração

**IP banido**:
IP de cliente que o Kamailio deixou de atender: mais requisições que o limite do pike em 2 s (banido por 5 min) ou falhas de autenticação acima de `AUTH_FAIL_LIMIT` (bloqueado por 15 min). Operadoras nunca são banidas. A aba Infraestrutura do Monitoramento lista e permite liberar.
_Avoid_: Blacklist, IP bloqueado (bloqueado é status cadastral)

**IP que recusou**:
O endereço de quem respondeu a falha na rede (a operadora na saída, o telefone da conta SIP na entrada), guardado no CDR em `reject_ip`. Mostra se o problema está no destino ou no Hermes: vazio quando o próprio Hermes recusou (conta offline, limite, bloqueio) ou quando ninguém respondeu (tempo esgotado).
_Avoid_: IP de origem, IP do erro

**Anúncio**:
Uma mensagem de áudio tocada para quem ligou explicando o motivo de falha.
_Avoid_: URA, mensagem, prompt

### Preço

**Destino**:
Um item do catálogo de nomes de prefixos (por exemplo "Móvel SP (11)"). Não tem preço; só nomeia e agrupa.
_Avoid_: Rota, prefixo solto, região

**Pacote de destinos**:
Uma lista pronta de destinos instalada de uma vez (Brasil, especiais, países). Instalar de novo não duplica.
_Avoid_: Importação, seed

**Plano de venda**:
O conjunto de preços que uma empresa paga por destino. Cada empresa tem um; empresas novas recebem o plano padrão.
_Avoid_: Tabela de preço, tarifa do cliente

**Tarifa de venda**:
O preço de um prefixo dentro de um plano de venda (por minuto, taxa de discagem, mínimo e incremento).
_Avoid_: Preço, tarifa do cliente

**Margem**:
Venda menos custo de uma chamada atendida, guardada no CDR junto dos dois valores.
_Avoid_: Lucro, ganho

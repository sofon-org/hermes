# Hermes

Plataforma de SIP trunking para empresas clientes de um provedor: recebe e origina chamadas dessas empresas, roteia para as operadoras e registra cada chamada para relatório. Uso ilimitado, controlado só por limite de canais simultâneos. Não é um PABX.

## Language

### Clientes

**Tenant**:
Uma empresa cliente, correspondente a exatamente um contrato no IXC. Totalmente isolada das outras e com domínio SIP próprio.
_Avoid_: Cliente, empresa, contrato, conta, revenda

**Domínio SIP**:
O domínio exclusivo de um tenant (ex: `empresa.voip.<dominio>`), que dá escopo aos nomes das contas SIP.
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

**Destino do DID**:
Para onde vai a chamada de entrada de um DID: uma conta SIP ou um IP.
_Avoid_: Encaminhamento, forward

**CallerID**:
O número de origem apresentado numa chamada de saída. Precisa ser um DID do próprio tenant.
_Avoid_: Bina, ANI, A-number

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
_Avoid_: Regra de discagem, dialplan, LCR

**Destino bloqueado**:
Um padrão de número que nenhuma conta SIP pode discar por padrão (internacional, 0300, 0900).
_Avoid_: Blacklist, prefixo proibido

**Chamada interna**:
Chamada entre duas contas SIP do mesmo tenant que não passa por nenhuma operadora.
_Avoid_: Ramal a ramal, on-net

### Capacidade

**Limite de canais**:
O máximo de chamadas simultâneas, contado separadamente para entrada e saída, definido no tenant e opcionalmente na conta SIP.
_Avoid_: Canais, linhas simultâneas, concorrência

**Alerta de fraude**:
O registro de que uma conta SIP passou do limite de chamadas para operadora num minuto. Só avisa; não bloqueia.
_Avoid_: Bloqueio, suspeita, alarme

### Chamadas

**CDR**:
O registro de uma chamada (origem, destino, tenant, conta SIP, tronco, duração, motivo de término), mantido por 2 anos.
_Avoid_: Bilhete, log de chamada, registro

**Motivo de falha**:
A razão pela qual uma chamada não completou, comunicada a quem ligou por código SIP e Q.850: conta offline, ocupado, DID inexistente, tenant bloqueado, limite de canais, destino bloqueado, operadoras falharam.
_Avoid_: Erro, cause code

**Anúncio**:
Uma mensagem de áudio tocada para quem ligou explicando o motivo de falha.
_Avoid_: URA, mensagem, prompt

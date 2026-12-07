# Restrição de destino por tenant e conta e liberação de internacional

Até aqui o destino bloqueado era só global: a regra `^(?!55)` do `kam_dialplan` (dpid 2) barrava todo número internacional e os prefixos de `blocked_destinations` completavam a lista. Não havia exceção, então nenhum tenant conseguia ligar para o exterior, e também não havia como restringir uma conta (uma conta SIP roubada liga para Cuba, satélite ou 0900 em minutos). Passa a existir restrição em três níveis e uma chave de liberação por tenant.

## Decisões

- **Três níveis, e cada um só restringe.** Global (já existia), tenant e conta SIP. O tenant e a conta acrescentam prefixos bloqueados, nunca desfazem o bloqueio do nível acima. Segue o molde do limite de canais (ADR-0017): o tenant é o teto e a conta é o sublimite.
- **Liberação de internacional é uma chave do tenant, desligada por padrão.** Ligada, desliga só a regra `^(?!55)` para aquele tenant e vale para todos os países. Não há lista de países e não existe a chave por conta (a conta só restringe).
- **Os prefixos cadastrados em `blocked_destinations` sempre valem**, também com a chave ligada. Se um tenant precisar de um desses destinos, o `super_admin` remove o prefixo da lista global (e vale para todos). Exceção por tenant para um prefixo específico fica fora desta versão.
- **Quem faz o quê.** Ligar a chave de internacional é do dono do sistema ou de um administrador do sistema (`super_admin`), com confirmação na tela. Restringir as contas do próprio tenant é permitido ao `admin` do tenant, mas o portal do tenant ainda não existe (`docs/plano-implementacao.md`): na primeira versão toda a edição é só da equipe do provedor, e a permissão do `admin` do tenant entra junto com o portal. O `user` não altera nada.
- **Quem já existe não muda.** A migration só cria os campos (chave desligada, listas vazias): internacional continua bloqueado e nenhum bloqueio extra aparece.
- **A decisão é tomada antes do roteamento**, no `route[OUTBOUND]`, junto de onde o destino bloqueado já é checado. Chamada barrada não consome canal, não vai para o LCR e é recusada com `403 Destination Blocked` e Q.850 21. Emergência (190 a 199) continua fora, como hoje.

## Considered Options

- **Lista de países liberados** (em vez de uma chave única): mantém Cuba e satélite fechados por padrão, mas foi descartada por mais cadastro. O risco de liberar "o exterior em geral" fica contido pelos prefixos cadastrados que sempre valem e pelo teto de minutos (ADR-0026).
- **Liberação por conta SIP:** descartada. Uma conta que fala com o exterior tem de estar num tenant que já foi liberado pelo provedor.

## Consequences

- **Prefixo E.164 não expressa "todos os celulares"** (55 + DDD + 9...): o celular tem o 9 depois do DDD, e o DDD varia, então não há um prefixo único. Bloquear celular de um DDD é `55<DDD>9`; bloquear celular do país inteiro pede uma regra de padrão (regex) por tenant, que fica fora desta versão.
- Mudou a regra no `kamailio.cfg`? Confira a view `kam_*` que carrega a chave e as listas do tenant e da conta, e vice-versa (`backend/drizzle/0002_kamailio_views.sql`, mais a migration nova).
- Mudar a chave ou qualquer lista dispara reload (`routing.changed`); chamadas em curso continuam, só as novas veem o valor novo.
- Tenant com internacional ligado e sem nenhum prefixo cadastrado em `blocked_destinations` fica sem barreira nenhuma para o exterior além do teto de minutos: o `super_admin` deve cadastrar ao menos os destinos de risco antes de ligar.

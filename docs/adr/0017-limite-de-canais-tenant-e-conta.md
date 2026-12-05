# Limite de canais: teto do tenant e sublimite da conta SIP

O limite de canais existe em dois níveis: o **tenant** (obrigatório, `tenants.max_inbound` e `max_outbound`) e a **conta SIP** (opcional, `sip_accounts.max_inbound` e `max_outbound`, `NULL` = "Padrão do tenant"). Entrada e saída são contadas separadamente. Os dois níveis valem juntos: nenhum sobrescreve o outro, e a chamada só passa se couber nos dois.

## Como o Kamailio decide

Os valores vêm das views `kam_*` para a htable em memória (`tenant=>ID::maxin|maxout`, `acct=>ID::maxin|maxout`; a conta só entra quando o campo não é `NULL`). A contagem usa perfis do módulo `dialog`: `tin`/`tout` (tenant) e `ain`/`aout` (conta). Rotas `LIMIT_OUT` e `LIMIT_IN` em `kamailio.cfg`:

1. Contagem do tenant `>=` teto do tenant: recusa.
2. A conta tem sublimite e a contagem dela `>=` sublimite: recusa.
3. Passou nos dois: a chamada entra nos dois perfis (`set_dlg_profile`) e sai deles quando o dialog termina.

Recusa é `503 Channel Limit Reached` com Q.850 34 (o CDR registra a causa). Só conta chamada com operadora; chamada interna e emergência (190 a 199) não consomem canal.

## Decisões

- **Sublimite é para repartir, não para ampliar.** Serve para uma conta não consumir todos os canais da empresa. O teto do tenant sempre vale.
- **Conta sem sublimite só obedece ao tenant.** Ela concorre com as demais pelos canais livres.
- **A API recusa sublimite maior que o tenant** (`400`, `assertReferences` em `sip-accounts.service.ts`), na entrada e na saída.
- **A soma dos sublimites pode passar do teto.** É permitido (overbooking): cada conta respeita o próprio limite, o tenant respeita o dele. Quem chegar primeiro ocupa os canais.
- **Na entrada, o sublimite só vale quando o DID entrega numa conta.** DID entregue por IP (sem conta) só passa pelo limite do tenant.

## Consequences

- **Baixar o limite do tenant não revalida as contas.** Se o tenant cai abaixo de um sublimite já gravado, o sublimite fica sem efeito (o teto trava antes). Não é erro, mas a tela da conta continua mostrando o valor antigo.
- Mudar qualquer limite dispara reload da htable (`routing.changed`); chamadas em andamento mantêm o perfil e só as novas veem o valor novo.
- Mudou a regra no `kamailio.cfg`? Confira as chaves `::maxin`/`::maxout` nas views (`0002_kamailio_views.sql`), e vice-versa.

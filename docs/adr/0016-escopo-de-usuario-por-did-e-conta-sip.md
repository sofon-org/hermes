# Escopo do usuário comum: lista de permissão de DIDs e contas SIP

Cada empresa (tenant) cria os próprios usuários do painel. O `admin` do tenant vê tudo do tenant e gerencia usuários `user`; o `user` enxerga só o que o admin atribuiu.

## Decisões

- **Lista de permissão.** Tabelas `user_dids` e `user_sip_accounts` (chave composta, `ON DELETE CASCADE`). Usuário sem atribuição não vê nada, nunca o tenant inteiro: esquecer de atribuir é falha segura.
- **Só leitura.** O `user` lê DIDs, contas SIP e CDRs dos seus itens. Não cria nem edita nada. Admin cria `user`; só `super_admin` cria `admin` (regra anterior mantida).
- **CDR por conta ou DID.** A chamada aparece se `sip_account_id` está nas contas atribuídas ou `did` nos números atribuídos. Usa os índices btree `cdrs_account_started_idx` e o filtro de tenant; o `did` passa pelo índice de tenant e é filtrado em seguida.
- **Escopo lido por requisição** (`lib/domain/scope.ts`), não no cache de sessão: mudar a atribuição vale na hora, sem invalidar nada. O join com o tenant descarta linha velha.
- **Lista vazia vira `false`.** `inList` nunca descarta a condição, senão "sem atribuição" viraria "vê tudo".
- **DID que sai do tenant** (devolvido ao estoque) apaga as linhas de `user_dids` na mesma transação: o cascade só cobre DELETE.
- **Fora do escopo do `user`:** métricas do tenant (`/metrics/*`) e a lista de usuários respondem 403, porque o total é do tenant todo e a lista expõe e-mails de colegas.
- **Dado da operadora não chega à empresa.** O CDR de quem não é `super_admin` sai sem tronco, IP que recusou, tarifa e custo estimado.
- **Atribuição vem na criação e no PATCH** (`didIds`, `sipAccountIds`). Todo id precisa ser do tenant do usuário (senão 404) e só o papel `user` aceita atribuição.
- **Portal.** Empresa usa `/portal` no mesmo painel (contas SIP, DIDs, chamadas e, para admin, usuários). `super_admin` segue nas telas de infraestrutura. O redirect do frontend só evita telas que dariam 403: o isolamento é da API.

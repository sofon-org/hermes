# Kamailio serve a configuração de cache em memória, recarregada via RPC

A API grava tenants, contas SIP, DIDs, rotas e troncos no Postgres e depois manda o Kamailio recarregar via RPC (`jsonrpcs`). O Kamailio responde às chamadas a partir de cache em memória (módulos nativos como `auth_db`, `permissions`, `dialplan`, `dispatcher`, `htable`). Nenhuma query ao banco acontece por chamada: consultar o Postgres a cada INVITE derruba o CPS sob carga ou flood, e interpolar dados do SIP em SQL abre brecha para injection.

## Considered Options

- **Query no Postgres por chamada** (`sqlops`): mais simples, mas acopla a latência do banco a cada chamada e é o principal vetor de SQL injection.
- **Redis consultado pelo Kamailio** (`ndb_redis`): rápido, mas cria uma segunda fonte de verdade para sincronizar. O Redis fica só para a API e os workers.

## Consequences

Toda escrita na API que afeta roteamento precisa disparar o reload correspondente. Se o reload falhar, a API precisa sinalizar, porque o Postgres e o Kamailio ficam divergentes.

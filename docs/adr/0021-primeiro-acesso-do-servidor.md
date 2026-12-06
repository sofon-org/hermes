# Primeiro acesso do servidor (bootstrap)

Servidor novo, banco sem nenhum usuário: o painel abre a tela `/setup` (o login redireciona para ela). Ali a pessoa cria o primeiro `super_admin`, o domínio SIP base e o plano de rotas inicial, e já entra logada. Substitui o `user:create` por linha de comando (que continua existindo para emergência).

## Decisões

- **Só vale sem usuários.** `POST /bootstrap` e `GET /bootstrap/status` são públicos, mas depois do primeiro usuário a criação responde 404 ("recurso indisponível"), como se a rota não existisse. A checagem roda de novo dentro da transação, com `pg_advisory_xact_lock`, para dois pedidos simultâneos não criarem dois administradores.
- **Token em produção.** Com `NODE_ENV=production` o header `x-bootstrap-token` (valor de `BOOTSTRAP_TOKEN`, mínimo 16 caracteres) é obrigatório; sem a variável definida a rota responde 500 pedindo para configurá-la. Em dev o token é opcional. Sem isso, quem chegasse primeiro a um servidor recém-subido viraria dono dele.
- **Senha escolhida na tela.** É a única exceção à regra "senha gerada pela API": ainda não existe quem entregue uma senha gerada. Mínimo de 12 caracteres, digitada duas vezes.
- **O que é criado, numa transação só:** o `super_admin`, um plano de rotas vazio (as rotas dependem de troncos que ainda não existem) e as configurações globais em `system_settings` (chave e valor): `sip_base_domain`, `default_route_plan_id` e `bootstrapped_at`.
- **A configuração é usada nos cadastros.** O formulário de empresa e o cadastro guiado sugerem `empresa.<domínio base>` e já escolhem o plano de rotas padrão. `GET` e `PATCH /system/settings` (super_admin) leem e alteram os dois valores; ainda não há tela para editá-los.
- **Sessão aberta no fim.** A API faz o login e devolve os cookies: a pessoa cai no painel sem digitar a senha de novo.
- **Fora do escopo por ora:** plano de venda padrão e pacotes de destinos. Eles dependem do ADR-0013, que ainda não está implementado.

## Consequences

- Servidor de produção novo precisa de `BOOTSTRAP_TOKEN` no `.env` antes do primeiro acesso; depois pode ser removido.
- Importar um backup (ADR-0019) restaura também `system_settings`, então o domínio base e o plano padrão voltam junto.
- O DNS `*.voip.<domínio>` continua sendo da pessoa: o Hermes só guarda o texto.

- **Atualização (ADR-0024):** o `super_admin` criado aqui é o dono do sistema (`is_owner`). A tela `/setup` tem dois passos (conta e servidor) e confere a senha em tempo real.

# Dono do sistema e administradores do sistema

Até aqui só existia o `super_admin` do primeiro acesso, e o painel não tinha como criar outro: a tela de usuários era sempre de uma empresa. A equipe do provedor precisa de mais gente com acesso de administrador do sistema, e de uma conta que os demais não possam mexer.

## Decisões

- **Mesmo papel, dois níveis.** Quem administra o sistema continua sendo `super_admin` (equipe interna, sem tenant). Em cima disso há o **dono do sistema**: o `super_admin` criado no `/setup`, marcado por `users.is_owner`. Os demais são **administradores do sistema**. Assim todos os guards existentes (`superAdminOnly`, `isSuperAdmin`) seguem valendo sem mudança.
- **Mesmas permissões, menos o dono.** O administrador faz tudo que o dono faz (empresas, troncos, tarifas, backup, criar e gerenciar outros administradores). A única exceção é a conta do dono: ninguém edita, bloqueia, apaga nem gera nova senha dela (`user.owner_protected`, 403). Ninguém mexe na própria conta por essa rota (`user.self_update_forbidden`), então o dono não é alterado por nenhum caminho.
- **Só um dono, garantido pelo banco:** índice único parcial `users_single_owner` (`WHERE is_owner`) e CHECK `users_owner_super_admin` (dono precisa ser `super_admin`). O bootstrap grava `is_owner = true`. Criar usuário pela API nunca cria dono. A migration 0022 marca o `super_admin` mais antigo de bancos já existentes.
- **Painel:** `/users?tab=admins` (aba na URL) lista e cria administradores, com gerar nova senha, bloquear e apagar (todos com confirmação). O dono aparece como "Dono do sistema" e a linha dele não tem ações. `AuthUser` e `UserSchema` ganharam `isOwner`.
- **Senha sempre gerada pela API:** `generatePassword` devolve 16 caracteres com minúscula, maiúscula, número e um especial, sem caracteres ambíguos (0/O, 1/l/I). Os especiais são `! @ # * - _ = + ?`, escolhidos por não quebrarem URL, shell, CSV nem HTML. O sorteio usa o CSPRNG, com o embaralhamento Fisher-Yates e sem viés de módulo. Vale para usuário novo, conta SIP e reset. A senha aparece uma vez (`SecretRevealDialog`) e o reset derruba as sessões da conta.

## Consequences

- **Não há transferência de dono.** Se o dono sair da empresa, hoje só dá para mudar `is_owner` direto no banco. Uma ação de transferir (dono atual escolhe um administrador) fica como próximo passo.
- Um administrador pode bloquear ou apagar outro administrador, inclusive o que o criou. Só o dono é imune. Se isso for demais, a regra de "administrador não mexe em administrador" é uma mudança pequena em `assertCanManage`.
- O cache de sessão no Redis (`users:auth:<id>`) guarda `isOwner`: depois de aplicar a migration num ambiente já em uso, o valor novo só aparece depois do TTL ou de limpar essas chaves.
- As migrations 0018 a 0022 são escritas à mão e os snapshots do drizzle estão defasados: `db:generate` gera um arquivo errado (repete tabelas que já existem). Escreva a migration à mão e inclua no `_journal.json` com `when` maior que o da anterior.

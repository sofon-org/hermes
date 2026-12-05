# Backup e restauração do sistema pelo painel

O `super_admin` exporta o **banco inteiro** pelo painel (menu Sistema, Backup) e importa o arquivo num sistema vazio. O caso de uso é migrar de servidor e ter uma cópia fora dele. O `pg_dump` diário do compose de produção continua existindo (ADR-0007 e `deploy/README.md`); esta é a via pela tela, feita para uma pessoa e não para o cron.

## Decisões

- **Banco inteiro, não só configuração.** O backup leva tudo que está no Postgres, inclusive CDR e histórico de monitoramento. Mantém IDs, hashes de senha e as partições do CDR, e não exige conciliar chaves naturais. Custo: o arquivo cresce com o CDR.
- **`pg_dump` e `pg_restore`, não SQL escrito à mão.** Formato custom comprimido, o mesmo do backup diário. A API chama os binários do Postgres (a imagem instala `postgresql18-client`; em dev, `PG_BIN_DIR`). A senha do banco vai por variáveis `PG*`, nunca em argumento, para não aparecer no `ps`.
- **Arquivo cifrado com senha digitada na hora.** AES-256-GCM, chave derivada por scrypt, formato `HRMSBK01 | salt | iv | cifrado | tag`. O arquivo carrega hashes de senha, HA1 das contas SIP e senhas de tronco, então não sai em texto puro. A senha não é guardada: perdeu, perdeu o backup. Por isso o export pede a senha duas vezes.
- **Import só em sistema vazio.** Sem nenhuma empresa cadastrada (409 caso contrário). Evita apagar produção por engano e dispensa lógica de mesclar. Quem precisa restaurar sobre um sistema com dados usa `pg_restore` no servidor.
- **Nada muda antes de a senha e o arquivo estarem certos.** O upload vai para um arquivo temporário (stream, sem carregar na memória), é decifrado para outro e só então a tag GCM é conferida (ela fica no fim do arquivo); em seguida `pg_restore --list` valida o dump. Senha errada ou arquivo alterado dá 400 sem tocar no banco.
- **Restauração atômica, sem `--clean`.** `pg_restore --clean` não consegue limpar tabela particionada (`cdrs`) e falha. O dump é convertido em SQL (`pg_restore --file`) e roda no `psql --single-transaction` com `ON_ERROR_STOP`, depois de recriar os schemas `public` e `drizzle`. Falhou em qualquer ponto: a transação desfaz tudo e o banco fica como estava.
- **Depois de restaurar:** migrations pendentes (backup de versão mais antiga), sessões e caches do Redis apagados (todos entram de novo, os usuários agora são os do backup) e reload completo do Kamailio.
- **Uma operação por vez** no processo (409 se houver export ou import em andamento).

## Consequences

- O arquivo passa pelo `/tmp` do container `api` (upload e versão decifrada): precisa de espaço livre de cerca de duas vezes o backup.
- O backup é feito sem permissões (`--no-owner --no-privileges`): depois de importar, rode `deploy/kamailio-role.sql` para devolver o `GRANT SELECT` das views ao usuário do Kamailio.
- As conexões já abertas da API e do worker guardam planos preparados das tabelas antigas: reinicie os dois depois do import. A tela avisa.
- A versão do `postgresql-client` precisa ser igual ou maior que a do servidor (18). Mudou o Postgres do compose? Mude o pacote do Dockerfile.
- Testado em dev contra um banco separado: export do banco de dev, import num banco vazio com as migrations, mesmas contagens (empresas, contas, usuários, CDRs, migrations); import em sistema com dados recusado (409); senha errada recusada (400).

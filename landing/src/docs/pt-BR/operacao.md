# Monitoramento, backup e operação

## Monitoramento

A tela de Monitoramento tem duas abas: Telefonia e Infraestrutura.

- **Tronco caído:** tronco ativo que não respondeu à sonda OPTIONS do Kamailio, feita a cada 15 segundos. Não tira o tronco do roteamento: o failover por timeout segue valendo. É diferente de "falhando", que é um tronco no ar com taxa de atendimento muito baixa.
- **Ramal offline:** conta SIP com senha, sem contato registrado no Kamailio agora. Conta por IP não registra e não é monitorada.
- **Aviso:** o painel avisa por webhook quando algo cai.
- **Infraestrutura:** serviços, fila de CDR, tráfego SIP e bloqueios de rede.

### IP banido

IP de cliente que o Kamailio deixou de atender: mais requisições que o limite do pike em 2 segundos (banido por 5 minutos) ou falhas de autenticação acima de `AUTH_FAIL_LIMIT` (bloqueado por 15 minutos). Operadoras nunca são banidas. A aba Infraestrutura lista os IPs e permite liberar.

## Backup

- **Diário:** o serviço `backup` faz um `pg_dump` por dia no volume `hermes_backups`, e `BACKUP_KEEP_DAYS` define quantos ficam. Configure o backup de volume do Dokploy para mandar esse volume a um S3: backup no mesmo disco não é backup.
- **Restaurar o diário:**

    ```bash
    pg_restore --clean --if-exists -d "$DATABASE_URL" /backups/hermes-AAAAMMDD-HHMM.dump
    ```

- **Pelo painel (migrar de servidor):** no menu Sistema, Backup, só para o `super_admin`. Exportar baixa o banco inteiro, inclusive o CDR, num arquivo `.hbk` cifrado com a senha que você digita. Sem a senha ele não abre.

### Importar num servidor novo

1. Suba o Postgres, rode as migrations e o Kamailio, e faça o primeiro acesso.
2. Entre no painel e importe o arquivo. A importação só roda em sistema sem empresas, restaura numa transação só (se falhar, o banco fica como estava) e derruba as sessões.
3. Reinicie `api` e `worker`, rode `kamailio-role.sql` no banco (o backup não leva permissões) e confira o monitoramento.

O arquivo passa pelo disco temporário do `api` (`/tmp`), que precisa de espaço livre de duas vezes o tamanho do backup.

## Homer

O painel do Homer fica em `127.0.0.1:9080`, acessado por túnel:

```bash
ssh -L 9080:127.0.0.1:9080 servidor
```

Abra `http://localhost:9080` e troque a senha padrão (`admin` / `sipcapture`) no primeiro acesso. O Homer guarda `HOMER_KEEP_DAYS` dias.

## Estatísticas de mídia

```bash
docker compose exec rtpengine rtpengine-stats
```

## Usuários do painel

- **Dono do sistema:** o `super_admin` criado no primeiro acesso. Só existe um, e nenhum outro usuário edita, bloqueia, apaga nem gera nova senha dele.
- **Administrador do sistema:** `super_admin` que não é o dono. É da equipe interna, sem empresa, com as mesmas permissões do dono, menos mexer na conta dele.
- **`admin` da empresa:** vê tudo do tenant e gerencia os usuários da empresa.
- **`user` da empresa:** vê só os DIDs e as contas SIP atribuídos a ele, e só lê.

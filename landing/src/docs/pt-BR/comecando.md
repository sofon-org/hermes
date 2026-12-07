# O que é o Hermes

O Hermes é um softswitch SIP para provedores que atendem empresas clientes (SIP trunking), feito com Kamailio, RTPengine, Docker e TypeScript. Ele recebe e origina as chamadas dessas empresas, roteia para as operadoras e registra cada chamada para relatório. O uso é ilimitado, controlado só pelo limite de canais simultâneos. Não é um PABX.

## As peças

| Peça                         | Papel                                                                                                    |
| ---------------------------- | -------------------------------------------------------------------------------------------------------- |
| Kamailio 6                   | Proxy SIP: recebe e origina as chamadas e escolhe a operadora. Configurado só por variáveis de ambiente. |
| RTPengine                    | Repassa o áudio sem transcodificar. Roda em userspace e, na VPS, pode usar o modo kernel.                |
| API, worker e painel         | Cadastros, rotas, tarifas e relatórios. O worker grava o CDR, recarrega o Kamailio e monitora.           |
| PostgreSQL, Redis e RabbitMQ | O Kamailio lê views `kam_*` no Postgres. O CDR passa por uma fila durável antes de virar linha.          |

Só o proxy e o repasse de mídia ficam no caminho da chamada. O resto cuida de cadastro, tarifa e relatório.

## Os conceitos

- **Tenant:** uma empresa cliente. Totalmente isolada das outras e com domínio SIP próprio.
- **Domínio SIP:** o domínio exclusivo do tenant (por exemplo `empresa.voip.seudominio.com`), que dá escopo aos nomes das contas SIP. Veja [DNS e domínio SIP](#/docs/dominios-sip).
- **Conta SIP:** uma identidade de telefonia dentro de um tenant, autenticada por senha ou por IP.
- **DID:** um número público (E.164) de um tenant, que recebe chamadas de entrada. Veja [DIDs e contas SIP](#/docs/numeros-e-contas).
- **Operadora e tronco:** a operadora completa as chamadas de saída e entrega as de entrada. O tronco é a conexão com ela.
- **Grupo de tronco e rota:** o grupo é uma lista ordenada de troncos, e a rota liga um padrão de número a um grupo. Veja [Rotas, grupos e tarifas](#/docs/roteamento).
- **CDR:** o registro de cada chamada, mantido por 2 anos. Veja [Chamadas (CDR) e erros SIP](#/docs/cdr).

## Por onde começar

1. Suba o ambiente de desenvolvimento: [Subir em desenvolvimento](#/docs/desenvolvimento).
2. Para colocar no ar numa VPS: [Deploy em produção](#/docs/deploy).
3. Depois do primeiro acesso, cadastre uma empresa, um tronco e uma rota pelo painel.

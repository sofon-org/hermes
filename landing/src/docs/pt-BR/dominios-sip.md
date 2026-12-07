# DNS e domínio SIP

Cada tenant tem o próprio domínio SIP (`empresax.voip.<dominio>`). É ele que separa os tenants no Kamailio: o mesmo ramal `1001` existe em duas empresas como `1001@empresax...` e `1001@empresay...`.

## Um registro só

Crie um registro `A` wildcard `*.voip.<dominio>` com o IP público fixo da VPS. Daí cada tenant novo funciona sem mexer no DNS. Confira com:

```bash
dig +short qualquer.voip.<dominio>
```

## O que o Hermes faz com o domínio

- **O Hermes não consulta o DNS.** O domínio é só um texto cadastrado no tenant, pelo painel ou por `POST /tenants`. O cadastro aceita qualquer domínio válido, resolva ou não. Quem faz o telefone chegar no servidor é o DNS.
- **O domínio não muda depois que o tenant tem contas SIP.** A API responde 409, porque as senhas das contas SIP dependem do domínio. Escolha antes de criar contas.

## Casos comuns

- **Cliente com domínio próprio** (`voz.cliente.com.br`): precisa de um registro `A` próprio para o IP da VPS.
- **Sem DNS, para testes:** no telefone, use o domínio do tenant e preencha o "outbound proxy" com `IP-da-VPS:5060`. Não precisa esperar propagação.
- **TLS:** está fora da primeira versão. Quando entrar, exige certificado wildcard `*.voip.<dominio>`.

# Domínio SIP por tenant

Cada tenant tem o próprio domínio SIP (`empresa.voip.<dominio>`), em vez de um domínio único com usuários prefixados. Isso isola os tenants de forma nativa no Kamailio (o mesmo `1001` pode existir em duas empresas) e mantém os nomes de conta limpos.

## Consequences

Exige DNS wildcard (`*.voip.<dominio>`) e, quando entrar TLS, certificado wildcard. Mudar para domínio único depois significaria reconfigurar todos os telefones dos clientes.

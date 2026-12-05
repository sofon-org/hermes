# Tudo em Docker via Dokploy, com Kamailio e RTPengine em host network e RTPengine em userspace

Nada é instalado direto na máquina: todos os serviços rodam em container, gerenciados pelo Dokploy. O Kamailio e o RTPengine usam `network_mode: host`, porque o RTP ocupa milhares de portas UDP e o NAT de portas do Docker não lida bem com isso. O RTPengine roda em modo userspace, já que o modo kernel exigiria instalar um módulo de kernel no host; para até 1000 canais o custo extra de CPU é aceitável.

## Consequences

O Traefik do Dokploy não participa do tráfego SIP/RTP. Firewall e portas SIP/RTP são responsabilidade do host. Se a CPU apertar, migrar para modo kernel quebra a regra "nada no host" e precisa de nova decisão: ela veio no ADR-0022 (modo kernel opcional).

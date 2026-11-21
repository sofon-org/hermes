# SIP proxy (Kamailio) em vez de PABX (Asterisk/FreeSWITCH)

O Hermes só roteia chamadas entre tenants e operadoras, sem URA, fila, correio de voz ou gravação. Por isso o núcleo é o Kamailio com RTPengine para mídia, e não um PABX como no MagnusBilling ou no sofon-pabx. Um SIP proxy aguenta 1000 canais com folga, não segura estado de mídia e expõe menos superfície de ataque.

## Consequences

Qualquer funcionalidade de PABX (URA, ring group, correio de voz) fica fora do escopo. Se aparecer, é um produto separado, não uma extensão do Hermes.

# Motivos de falha via Q.850 na v1; servidor de anúncios futuro só toca áudio

Na v1, cada motivo de falha é respondido com código SIP e header `Reason: Q.850` (ex: `480` com cause 20 para conta offline), e a operadora de quem ligou toca a própria mensagem. O roteamento já tem um ponto de desvio (`failure_route`) para um servidor de anúncios (container FreeSWITCH) ser plugado depois, onde a operadora não tocar nada.

## Consequences

O servidor de anúncios só toca áudio, sem lógica de negócio. Colocar URA, fila ou correio de voz nele viola a [ADR-0001](./0001-sip-proxy-sem-pabx.md).

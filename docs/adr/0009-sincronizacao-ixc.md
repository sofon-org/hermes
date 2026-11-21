# Status do tenant sincronizado com o IXC, com o bloqueio manual por cima

O worker lê o contrato de cada tenant no IXC (`cliente_contrato`) e bloqueia o tenant quando o contrato não está ativo (P, I, N, D) ou a internet está desativada ou bloqueada (D, CM, CA, FA); quando o contrato volta a valer, desbloqueia. Quem bloqueou fica registrado (`tenants.blocked_by`): bloqueio feito no painel é manual e a sincronização nunca o desfaz, porque o motivo pode ser outro (fraude, pedido do cliente). Contrato não lido (IXC fora, contrato não encontrado) não muda nada, e uma rodada que bloquearia mais de `IXC_MAX_BLOCK_RATIO` dos tenants é abortada: isso indica defeito no IXC, não inadimplência em massa.

## Considered Options

- **Webhook do IXC:** reação imediata, mas depende de configuração do lado do IXC e perde eventos se o Hermes estiver fora. Polling a cada `IXC_SYNC_SECONDS` se corrige sozinho.
- **IXC sempre manda:** mais simples, mas reativaria em minutos um tenant bloqueado à mão por fraude.

# RTPengine: faixa de portas larga e modo kernel opcional

O teste de carga (`docs/performance-medicoes.md`) mostrou dois limites da mídia: a faixa de portas do RTPengine esgotou perto de 3000 canais e a CPU de mídia em userspace é o que cresce com o número de chamadas (cerca de 1,3 núcleo para mil canais com áudio, estimativa linear). Este ADR trata os dois no mesmo servidor. Distribuir a mídia por vários servidores fica para outro ADR.

## Decisões

- **Faixa de portas de 10000 a 60000** no compose de produção (`RTP_PORT_MIN` e `RTP_PORT_MAX`, mesmo valor no `deploy/firewall.nft`). São ~4 portas por chamada (2 por perna), então 50 mil portas seguram cerca de 12 mil chamadas, contra ~5 mil na faixa antiga de 20 mil.
- **Portas efêmeras do host em 60001-65535** (`deploy/sysctl-hermes.conf`), porque com host network a faixa RTP e as portas de saída do host dividem o mesmo espaço e o padrão do Linux (32768-60999) colide com ela. O mesmo arquivo sobe o `nf_conntrack_max`.
- **Modo kernel opcional** (`RTP_KERNEL=1`, padrão 0): o RTPengine encaminha a mídia dos fluxos já estabelecidos dentro do kernel, sem passar pelo userspace, com bem menos CPU. Precisa do módulo `xt_RTPENGINE` no host (pacote `rtpengine-kernel-dkms` e os headers do kernel), do `cap_add: NET_ADMIN` no container e de host network. O próprio rtpengine cria a tabela 0 e a regra nftables.
- **Nunca falha por causa do kernel:** o `entrypoint.sh` só ativa o modo se `/proc/rtpengine/control` existir. Sem o módulo, loga o aviso e segue em userspace, como antes. Versão do módulo diferente da do daemon (ambos 12.5 no Debian trixie) também cai em userspace, porque não usamos `--no-fallback`.
- Dev e Mac continuam em userspace: o módulo não existe lá e a faixa do compose de dev (30000-40000) é só para o teste de carga.

## Consequences

- Isto quebra a regra "nada instalado no host" do ADR-0003, mas só quando `RTP_KERNEL=1`: o host passa a ter o módulo DKMS (que precisa de recompilação a cada atualização de kernel) e o container ganha `NET_ADMIN`. Quem fica em userspace continua com tudo em container.
- O `NET_ADMIN` fica no compose de produção mesmo com `RTP_KERNEL=0`, sem uso. O compose não tem como ligar capability por variável.
- **Não foi testado:** o módulo de kernel não existe no Mac de desenvolvimento. O que foi verificado: o entrypoint cai em userspace sem o módulo, e o RTPengine 12.5 da imagem aceita as opções `--table` e `--nftables-*`. A ativação real e o ganho de CPU precisam ser medidos numa VPS (checklist em `docs/checklist-vps.md`).
- O monitoramento da infraestrutura ainda não mostra se a mídia está em kernel ou userspace.

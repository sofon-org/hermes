// Tráfego de rede: mídia (RTP) retransmitida pelo RTPengine e recebido e enviado pelas placas do servidor.
// A taxa vem da diferença entre duas leituras, então a primeira aparece vazia.
import { Card } from "@/components/ui/card"
import type { InfraHealth } from "@/hooks/use-monitoring"
import { cn } from "@/lib/utils"
import { cardDanger } from "./card-styles"

const number = (value: number | null, digits = 0) =>
    value === null ? "-" : value.toLocaleString("pt-BR", { maximumFractionDigits: digits })

// Bytes por segundo em bits por segundo, a unidade que se usa para link: "1,2 Mbps".
export const formatBitrate = (bytesPerSecond: number | null) => {
    if (bytesPerSecond === null) return "-"
    const bits = bytesPerSecond * 8
    if (bits >= 1e9) return `${number(bits / 1e9, 2)} Gbps`
    if (bits >= 1e6) return `${number(bits / 1e6, 2)} Mbps`
    if (bits >= 1e3) return `${number(bits / 1e3, 1)} kbps`
    return `${number(bits)} bps`
}

export const formatTotalBytes = (bytes: number | null) => {
    if (bytes === null) return "-"
    if (bytes >= 1024 ** 4) return `${number(bytes / 1024 ** 4, 2)} TB`
    if (bytes >= 1024 ** 3) return `${number(bytes / 1024 ** 3, 2)} GB`
    if (bytes >= 1024 ** 2) return `${number(bytes / 1024 ** 2, 1)} MB`
    return `${number(bytes / 1024, 1)} KB`
}

function Metric({ label, value, hint, danger }: { label: string; value: string; hint: string; danger?: boolean }) {
    return (
        <Card className={cn("gap-0 px-4", danger && cardDanger)}>
            <p className="text-muted-foreground text-xs">{label}</p>
            <p className="mt-1 text-2xl leading-none font-semibold tracking-tight tabular-nums">{value}</p>
            <p className="text-muted-foreground mt-1.5 text-xs">{hint}</p>
        </Card>
    )
}

export function InfraNetwork({ network }: { network: InfraHealth["network"] }) {
    const { media, host } = network
    return (
        <div className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <Metric
                    label="Mídia (RTP)"
                    value={media ? formatBitrate(media.bytesPerSecond) : "-"}
                    hint={
                        media
                            ? `${number(media.packetsPerSecond)} pacotes/s, ${number(media.sessions)} sessões`
                            : "RTPengine sem resposta na porta de controle"
                    }
                />
                <Metric
                    label="Mídia retransmitida"
                    value={media ? formatTotalBytes(media.relayedBytes) : "-"}
                    hint={media ? `${number(media.relayedPackets)} pacotes desde o boot` : "-"}
                />
                <Metric
                    label="Perda e erros de mídia"
                    value={media ? number(media.packetsLost) : "-"}
                    danger={media !== null && (media.packetsLost ?? 0) + (media.packetErrors ?? 0) > 0}
                    hint={media ? `${number(media.packetErrors)} erros de envio desde o boot` : "-"}
                />
                <Metric
                    label="Placa de rede"
                    value={host ? `↓ ${formatBitrate(host.rxBytesPerSecond)}` : "-"}
                    hint={
                        host
                            ? `↑ ${formatBitrate(host.txBytesPerSecond)} enviado, ${formatTotalBytes(host.rxBytes)} recebido e ${formatTotalBytes(host.txBytes)} enviado desde o boot`
                            : "Só disponível no servidor Linux (nesta máquina não há /proc/net/dev)"
                    }
                />
            </div>
            <p className="text-muted-foreground text-xs">
                A mídia mostra o que o RTPengine retransmite: cada pacote entra e sai uma vez, então recebido e enviado
                são iguais. A placa de rede soma o servidor todo (SIP, API, banco), sem loopback nem interfaces do
                Docker.
            </p>
        </div>
    )
}

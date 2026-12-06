// Tráfego de rede: mídia (RTP) retransmitida pelo RTPengine e recebido e enviado pelas placas do servidor.
// A taxa vem da diferença entre duas leituras, então a primeira aparece vazia.
import { useTranslation } from "react-i18next"
import { Card } from "@/components/ui/card"
import type { InfraHealth } from "@/hooks/use-monitoring"
import { formatNumber } from "@/lib/locale"
import { cn } from "@/lib/utils"
import { cardDanger } from "./card-styles"

const number = (value: number | null, digits = 0) =>
    value === null ? "-" : formatNumber(value, { maximumFractionDigits: digits })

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
    const { t } = useTranslation("monitoring")
    const { media, host } = network
    return (
        <div className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <Metric
                    label={t("net.media")}
                    value={media ? formatBitrate(media.bytesPerSecond) : "-"}
                    hint={
                        media
                            ? t("net.mediaHint", {
                                  packets: number(media.packetsPerSecond),
                                  sessions: number(media.sessions),
                              })
                            : t("net.mediaNoReply")
                    }
                />
                <Metric
                    label={t("net.relayed")}
                    value={media ? formatTotalBytes(media.relayedBytes) : "-"}
                    hint={media ? t("net.relayedHint", { packets: number(media.relayedPackets) }) : "-"}
                />
                <Metric
                    label={t("net.lost")}
                    value={media ? number(media.packetsLost) : "-"}
                    danger={media !== null && (media.packetsLost ?? 0) + (media.packetErrors ?? 0) > 0}
                    hint={media ? t("net.lostHint", { errors: number(media.packetErrors) }) : "-"}
                />
                <Metric
                    label={t("net.nic")}
                    value={host ? `↓ ${formatBitrate(host.rxBytesPerSecond)}` : "-"}
                    hint={
                        host
                            ? t("net.nicHint", {
                                  tx: formatBitrate(host.txBytesPerSecond),
                                  rxBytes: formatTotalBytes(host.rxBytes),
                                  txBytes: formatTotalBytes(host.txBytes),
                              })
                            : t("net.nicOnlyLinux")
                    }
                />
            </div>
            <p className="text-muted-foreground text-xs">{t("net.note")}</p>
        </div>
    )
}

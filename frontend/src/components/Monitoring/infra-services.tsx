// Saúde da infraestrutura: um cartão por serviço (no ar, degradado ou fora) e os números que mostram pressão no sistema
// (fila de CDR, canais, requisições SIP por segundo, memória, latência da API).
import { ActivityIcon, HardDriveIcon } from "lucide-react"
import type { ComponentType, ReactNode } from "react"
import { useTranslation } from "react-i18next"
import { SiBun, SiKamailio, SiPostgresql, SiRabbitmq, SiRedis } from "react-icons/si"
import { type Tone, ToneBadge, toneClasses } from "@/components/shared/badges/tone-badge"
import { Card } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import {
    formatBytes,
    formatSpan,
    type InfraHealth,
    type InfraService,
    serviceStatusLabel,
    translateDetail,
} from "@/hooks/use-monitoring"
import { formatNumber as formatLocaleNumber } from "@/lib/locale"
import { cn } from "@/lib/utils"
import { cardDanger } from "./card-styles"

const statusTones: Record<InfraService["status"], Tone> = {
    up: "success",
    degraded: "warning",
    down: "danger",
    disabled: "neutral",
}

// Logo de cada serviço, sem cor de marca; RTPengine não tem logo na biblioteca, então usa o ícone de atividade.
const serviceIcons: Record<string, ComponentType<{ className?: string }>> = {
    postgres: SiPostgresql,
    redis: SiRedis,
    rabbitmq: SiRabbitmq,
    kamailio: SiKamailio,
    rtpengine: ActivityIcon,
    worker: SiBun,
}

const formatNumber = (value: number | null, digits = 0) =>
    value === null ? "-" : formatLocaleNumber(value, { maximumFractionDigits: digits })

export function ServiceCards({ services, loading }: { services: InfraService[]; loading: boolean }) {
    const { t } = useTranslation("monitoring")
    if (loading) {
        return (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {["a", "b", "c", "d", "e", "f"].map((key) => (
                    <Skeleton key={key} className="h-[76px] rounded-xl" />
                ))}
            </div>
        )
    }
    return (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {services.map((service) => {
                const Icon = serviceIcons[service.key] ?? HardDriveIcon
                return (
                    <Card
                        key={service.key}
                        className={cn("flex-row items-center gap-3 px-4", service.status === "down" && cardDanger)}
                    >
                        {/* fora do ar: círculo e logo ficam vermelhos, como no resumo do monitoramento */}
                        <span
                            className={cn(
                                "bg-muted text-muted-foreground grid size-9 shrink-0 place-items-center rounded-full",
                                service.status === "down" && toneClasses.danger,
                            )}
                        >
                            <Icon className="size-[18px]" />
                        </span>
                        <div className="min-w-0 flex-1">
                            <p className="text-[13px] font-medium">{service.name}</p>
                            <p className="text-muted-foreground truncate text-xs">
                                {(service.detail ? translateDetail(service.detail, service.detailParams) : null) ??
                                    (service.latencyMs === null
                                        ? t("service.responding")
                                        : `${formatNumber(service.latencyMs, 1)} ms`)}
                            </p>
                        </div>
                        <ToneBadge tone={statusTones[service.status]}>{serviceStatusLabel(service.status)}</ToneBadge>
                    </Card>
                )
            })}
        </div>
    )
}

function Metric({
    label,
    value,
    hint,
    danger,
}: {
    label: string
    value: ReactNode
    hint?: ReactNode
    danger?: boolean
}) {
    return (
        <Card className={cn("gap-0 px-4", danger && cardDanger)}>
            <p className="text-muted-foreground text-xs">{label}</p>
            <p className="mt-1 text-2xl leading-none font-semibold tracking-tight tabular-nums">{value}</p>
            {hint ? <p className="text-muted-foreground mt-1.5 text-xs">{hint}</p> : null}
        </Card>
    )
}

export function InfraMetrics({ infra }: { infra: InfraHealth }) {
    const { t } = useTranslation("monitoring")
    const { cdrQueue, kamailio, api } = infra
    const memory = kamailio.memory
    const memoryPercent = memory ? Math.round((memory.usedBytes / memory.totalBytes) * 100) : null
    const queueBad = cdrQueue.status === "down" || cdrQueue.status === "degraded"
    return (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Metric
                label={t("metrics.queue")}
                value={formatNumber(cdrQueue.messages)}
                danger={queueBad}
                hint={
                    cdrQueue.consumers === 0
                        ? t("metrics.noConsumer")
                        : cdrQueue.messages !== null && cdrQueue.messages > cdrQueue.warnAt
                          ? t("metrics.queueHigh", { warnAt: cdrQueue.warnAt })
                          : t("metrics.consumers", { count: cdrQueue.consumers ?? 0 })
                }
            />
            <Metric
                label={t("metrics.channels")}
                value={formatNumber(kamailio.activeChannels)}
                hint={t("metrics.channelsHint")}
            />
            <Metric
                label={t("metrics.sipPerSecond")}
                value={formatNumber(kamailio.requestsPerSecond, 1)}
                hint={t("metrics.requestsSinceBoot", { value: formatNumber(kamailio.requests) })}
            />
            <Metric
                label={t("metrics.kamailioMemory")}
                value={memoryPercent === null ? "-" : `${memoryPercent}%`}
                danger={memoryPercent !== null && memoryPercent >= 85}
                hint={
                    memory
                        ? t("metrics.memoryOf", {
                              used: formatBytes(memory.usedBytes),
                              total: formatBytes(memory.totalBytes),
                          })
                        : undefined
                }
            />
            <Metric
                label={t("metrics.kamailioUptime")}
                value={kamailio.uptimeSeconds === null ? "-" : formatSpan(kamailio.uptimeSeconds)}
                hint={t("metrics.droppedErrors", {
                    dropped: formatNumber(kamailio.dropped),
                    errors: formatNumber(kamailio.errors),
                })}
            />
            <Metric
                label={t("metrics.apiP95")}
                value={api.requests.windowSize ? `${formatNumber(api.requests.latencyMs.p95, 0)} ms` : "-"}
                hint={t("metrics.apiLatencyHint", {
                    p50: formatNumber(api.requests.latencyMs.p50, 0),
                    max: formatNumber(api.requests.latencyMs.max, 0),
                })}
            />
            <Metric
                label={t("metrics.api5xx")}
                value={formatNumber(api.requests.statusCodes["5xx"])}
                danger={api.requests.statusCodes["5xx"] > 0}
                hint={t("metrics.requestsSinceBoot", { value: formatNumber(api.requests.total) })}
            />
            <Metric
                label={t("metrics.apiMemory")}
                value={`${formatNumber(api.memoryMb.rss)} MB`}
                hint={t("metrics.apiUptime", { span: formatSpan(api.uptimeSeconds) })}
            />
        </div>
    )
}

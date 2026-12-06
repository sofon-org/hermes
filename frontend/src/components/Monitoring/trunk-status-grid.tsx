// Um cartão por tronco: estado, disponibilidade e faixa de 24 h. Tronco caído vem primeiro, aberto, com motivo, chamadas
// que falharam, nota de failover, últimas mudanças e atalho para o CDR dele.
import { Link } from "@tanstack/react-router"
import { format } from "date-fns"
import { ArrowRightIcon } from "lucide-react"
import { useTranslation } from "react-i18next"
import { Card } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import {
    availabilityTone,
    formatAvailability,
    formatSpan,
    sinceShort,
    type TrunkStatus,
    translateDetail,
} from "@/hooks/use-monitoring"
import { cn } from "@/lib/utils"
import { cardDanger } from "./card-styles"
import type { TrunkStatusGridProps } from "./types"
import { UptimeStrip } from "./uptime-strip"

const order = { down: 0, up: 1 } as const

const toneText = {
    success: "text-emerald-600 dark:text-emerald-400",
    warning: "text-amber-600 dark:text-amber-400",
    danger: "text-red-600 dark:text-red-400",
    neutral: "text-muted-foreground",
} as const

function StateDot({ state }: { state: TrunkStatus["state"] }) {
    return (
        <span className="relative flex size-2.5 shrink-0">
            {state === "down" ? (
                <span className="absolute inline-flex size-full animate-ping rounded-full bg-red-500/60" />
            ) : null}
            <span
                className={cn(
                    "relative inline-flex size-2.5 rounded-full",
                    state === "up" && "bg-emerald-500",
                    state === "down" && "bg-red-500",
                    state === null && "bg-muted-foreground/40",
                )}
            />
        </span>
    )
}

function DownDetails({ trunk }: { trunk: TrunkStatus }) {
    const { t } = useTranslation("monitoring")
    return (
        <div className="mt-3 grid gap-x-8 gap-y-4 border-t border-red-500/20 pt-3 text-xs md:grid-cols-2">
            <div className="space-y-3">
                <dl className="grid grid-cols-2 gap-x-4 gap-y-2">
                    <div>
                        <dt className="text-muted-foreground">{t("trunk.downSince")}</dt>
                        <dd className="mt-0.5 font-medium">
                            {trunk.since ? `${format(new Date(trunk.since), "dd/MM HH:mm")} ` : null}
                            <span className="text-muted-foreground font-normal">({sinceShort(trunk.since)})</span>
                        </dd>
                    </div>
                    <div>
                        <dt className="text-muted-foreground">{t("trunk.failures24h")}</dt>
                        <dd className="mt-0.5 font-medium tabular-nums">{trunk.failedCalls24h}</dd>
                    </div>
                    <div className="col-span-2">
                        <dt className="text-muted-foreground">{t("trunk.reason")}</dt>
                        <dd className="mt-0.5 font-medium">
                            {trunk.detail ? translateDetail(trunk.detail) : t("trunk.noOptionsReply")}
                        </dd>
                    </div>
                </dl>
                <p className="text-muted-foreground">{t("trunk.failoverNote")}</p>
                <Link
                    to="/cdrs"
                    search={{ trunk: trunk.id }}
                    className="text-foreground inline-flex items-center gap-1 font-medium underline-offset-4 hover:underline"
                >
                    {t("trunk.viewCalls")}
                    <ArrowRightIcon className="size-3.5" />
                </Link>
            </div>
            {trunk.recentChanges.length > 0 ? (
                <div>
                    <p className="text-muted-foreground mb-1.5">{t("trunk.recentChanges")}</p>
                    <ul className="space-y-1">
                        {trunk.recentChanges.slice(0, 5).map((change) => (
                            <li key={change.at} className="flex items-center justify-between gap-3">
                                <span className={change.state === "down" ? "text-red-500" : "text-emerald-500"}>
                                    {change.state === "down" ? t("trunk.wentDown") : t("trunk.cameBack")}{" "}
                                    {format(new Date(change.at), "HH:mm")}{" "}
                                    <span className="text-muted-foreground">({sinceShort(change.at)})</span>
                                </span>
                                {change.previousSeconds !== null ? (
                                    <span className="text-muted-foreground">
                                        {change.state === "down" ? t("trunk.wasUp") : t("trunk.wasDownState")}{" "}
                                        {formatSpan(change.previousSeconds)}
                                    </span>
                                ) : null}
                            </li>
                        ))}
                    </ul>
                </div>
            ) : null}
        </div>
    )
}

export function TrunkStatusGrid({ trunks, loading }: TrunkStatusGridProps) {
    const { t } = useTranslation("monitoring")
    if (loading) {
        return (
            <div className="grid grid-cols-[repeat(auto-fill,minmax(300px,1fr))] gap-3">
                {["a", "b", "c"].map((key) => (
                    <Skeleton key={key} className="h-[116px] rounded-xl" />
                ))}
            </div>
        )
    }
    if (trunks.length === 0) {
        return (
            <p className="text-muted-foreground rounded-xl border px-4 py-6 text-center text-[13px]">
                {t("trunk.empty")}{" "}
                <Link to="/trunks" className="text-foreground underline">
                    {t("trunk.register")}
                </Link>
                .
            </p>
        )
    }
    const sorted = [...trunks].sort(
        (a, b) => (a.state ? order[a.state] : 2) - (b.state ? order[b.state] : 2) || a.name.localeCompare(b.name),
    )
    return (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(300px,1fr))] items-start gap-3">
            {sorted.map((trunk) => {
                const down = trunk.state === "down"
                const tone = availabilityTone(trunk.uptime.percent)
                return (
                    <Card key={trunk.id} className={cn("gap-0 px-4 py-3.5", down && cn(cardDanger, "col-span-full"))}>
                        <div className="flex items-center gap-3">
                            <StateDot state={trunk.state} />
                            <div className="min-w-0 flex-1">
                                <p className="truncate text-[13px] leading-tight font-medium">{trunk.name}</p>
                                <p className="text-muted-foreground mt-0.5 truncate font-mono text-[11px]">
                                    {trunk.host}:{trunk.port}
                                </p>
                            </div>
                            <div className="shrink-0 text-right leading-tight">
                                <p
                                    className={cn(
                                        "text-xs font-medium",
                                        down
                                            ? "text-red-500"
                                            : trunk.state === "up"
                                              ? "text-emerald-600 dark:text-emerald-400"
                                              : "text-muted-foreground",
                                    )}
                                >
                                    {down ? t("trunk.down") : trunk.state === "up" ? t("trunk.up") : t("trunk.waiting")}
                                </p>
                                <p className="text-muted-foreground mt-0.5 text-[11px]">{sinceShort(trunk.since)}</p>
                            </div>
                        </div>
                        <div className="mt-3">
                            <UptimeStrip blocks={trunk.uptime.blocks} />
                            <div className="text-muted-foreground mt-1.5 flex items-center justify-between text-[11px]">
                                <span>{t("trunk.hoursAgo")}</span>
                                <span className={cn("font-medium tabular-nums", toneText[tone])}>
                                    {t("trunk.available", { percent: formatAvailability(trunk.uptime.percent) })}
                                </span>
                                <span>{t("trunk.now")}</span>
                            </div>
                        </div>
                        {down ? <DownDetails trunk={trunk} /> : null}
                    </Card>
                )
            })}
        </div>
    )
}

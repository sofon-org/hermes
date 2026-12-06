// Últimas chamadas em linhas: hora, origem para destino, motivo da falha e duração.
import { Link } from "@tanstack/react-router"
import { ArrowRightIcon, PhoneIcon } from "lucide-react"
import { useTranslation } from "react-i18next"
import { ToneBadge } from "@/components/shared/badges/tone-badge"
import { Skeleton } from "@/components/ui/skeleton"
import { cdrReasonLabel, isCdrAnswered } from "@/hooks/use-cdrs"
import { formatDuration } from "@/hooks/use-metrics"
import { formatDayTime } from "@/lib/format-datetime"
import type { RecentCallsProps } from "./types"

export function RecentCalls({ calls, loading, onSelect }: RecentCallsProps) {
    const { t } = useTranslation("dashboard")
    return (
        <section className="bg-card/40 flex flex-col overflow-hidden rounded-xl border">
            <header className="flex items-center justify-between border-b px-4 py-2.5">
                <h2 className="text-[13px] font-medium">
                    {t("recent.title")} <span className="text-muted-foreground font-normal">· {t("recent.last7")}</span>
                </h2>
                <Link to="/cdrs" className="text-muted-foreground hover:text-foreground text-xs">
                    {t("recent.viewAll")}
                </Link>
            </header>
            {loading ? (
                <div className="space-y-2 p-4">
                    {["a", "b", "c", "d"].map((key) => (
                        <Skeleton key={key} className="h-8 w-full rounded-lg" />
                    ))}
                </div>
            ) : calls.length === 0 ? (
                <div className="text-muted-foreground flex flex-1 flex-col items-center justify-center gap-2 px-4 py-10 text-center text-[13px]">
                    <PhoneIcon className="size-5" />
                    {t("recent.empty")}
                </div>
            ) : (
                <ul className="divide-y">
                    {calls.map((call) => {
                        const answered = isCdrAnswered(call)
                        const reason = cdrReasonLabel(call.sipCode, call.q850Cause)
                        return (
                            <li key={call.id}>
                                <button
                                    type="button"
                                    onClick={() => onSelect(call)}
                                    className="hover:bg-accent/50 flex w-full cursor-pointer items-center gap-3 px-4 py-2.5 text-left transition-colors"
                                >
                                    <span className="text-muted-foreground w-24 shrink-0 text-xs whitespace-nowrap tabular-nums">
                                        {formatDayTime(call.startedAt)}
                                    </span>
                                    <span className="min-w-0 flex-1 truncate font-mono text-xs">
                                        {call.src ?? "-"}{" "}
                                        <ArrowRightIcon className="text-muted-foreground inline size-3" />{" "}
                                        {call.dst ?? "-"}
                                    </span>
                                    <ToneBadge tone={answered ? "success" : "danger"}>
                                        {answered
                                            ? t("recent.answered")
                                            : (reason ?? t("recent.failure", { code: call.sipCode }))}
                                    </ToneBadge>
                                    <span className="text-muted-foreground w-12 shrink-0 text-right text-xs tabular-nums">
                                        {formatDuration(call.duration)}
                                    </span>
                                </button>
                            </li>
                        )
                    })}
                </ul>
            )}
        </section>
    )
}

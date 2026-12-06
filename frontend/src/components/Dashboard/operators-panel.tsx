// Estado das operadoras (troncos): ponto de cor por situação e a taxa de atendimento do período, quando há chamadas.
import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"
import { Skeleton } from "@/components/ui/skeleton"
import type { OperatorHealth } from "@/hooks/use-dashboard"
import { formatPercent } from "@/hooks/use-metrics"
import { cn } from "@/lib/utils"
import type { OperatorsPanelProps } from "./types"

const dotClass: Record<OperatorHealth["state"], string> = {
    active: "bg-emerald-500",
    failing: "bg-red-500",
    inactive: "bg-muted-foreground/40",
    down: "animate-pulse bg-red-500",
}

export function OperatorsPanel({ operators, loading }: OperatorsPanelProps) {
    const { t } = useTranslation("dashboard")
    return (
        <section className="bg-card/40 flex flex-col overflow-hidden rounded-xl border lg:h-0 lg:min-h-full">
            <header className="flex shrink-0 items-center justify-between border-b px-4 py-2.5">
                <h2 className="text-[13px] font-medium">{t("operators.title")}</h2>
                <Link to="/trunks" className="text-muted-foreground hover:text-foreground text-xs">
                    {t("operators.manage")}
                </Link>
            </header>
            {loading ? (
                <div className="space-y-2 p-4">
                    {["a", "b", "c", "d"].map((key) => (
                        <Skeleton key={key} className="h-8 w-full rounded-lg" />
                    ))}
                </div>
            ) : operators.length === 0 ? (
                <p className="text-muted-foreground p-4 text-[13px]">{t("operators.empty")}</p>
            ) : (
                <ul className="min-h-0 flex-1 divide-y overflow-y-auto">
                    {operators.map((operator) => (
                        <li key={operator.id} className="flex items-center gap-3 px-4 py-2.5">
                            <span className={cn("size-2 shrink-0 rounded-full", dotClass[operator.state])} />
                            <div className="min-w-0 flex-1">
                                <p className="truncate text-[13px]">{operator.name}</p>
                                <p className="text-muted-foreground truncate font-mono text-xs">{operator.target}</p>
                            </div>
                            <div className="text-right text-xs">
                                <p
                                    className={cn(
                                        (operator.state === "failing" || operator.state === "down") &&
                                            "text-red-600 dark:text-red-400",
                                    )}
                                >
                                    {t(`operators.state.${operator.state}`)}
                                </p>
                                <p className="text-muted-foreground tabular-nums">
                                    {operator.asr === null
                                        ? t("operators.noCalls")
                                        : t("operators.asr", { value: formatPercent(operator.asr) })}
                                </p>
                            </div>
                        </li>
                    ))}
                </ul>
            )}
        </section>
    )
}

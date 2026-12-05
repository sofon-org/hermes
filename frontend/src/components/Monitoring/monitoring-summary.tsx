// Resumo do monitoramento em três cartões: troncos no ar, ramais online e ramais offline. A cor só aparece onde há problema
// de verdade (tronco caído), para o vermelho continuar significando alerta.
import { AlertTriangleIcon, CheckCircle2Icon, NetworkIcon, PhoneIcon, PhoneOffIcon } from "lucide-react"
import type { ReactNode } from "react"
import { toneClasses } from "@/components/shared/badges/tone-badge"
import { Card } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { isStale, since } from "@/hooks/use-monitoring"
import { cn } from "@/lib/utils"
import { cardDanger } from "./card-styles"
import type { MonitoringSummaryProps } from "./types"

type StatProps = {
    icon: ReactNode
    label: string
    value: ReactNode
    hint: ReactNode
    tone?: "danger" | "success"
}

function Stat({ icon, label, value, hint, tone }: StatProps) {
    return (
        <Card className={cn("flex-row items-start gap-3.5 px-4", tone === "danger" && cardDanger)}>
            <span
                className={cn(
                    "bg-muted text-muted-foreground grid size-9 shrink-0 place-items-center rounded-full",
                    tone === "danger" && toneClasses.danger,
                    tone === "success" && toneClasses.success,
                )}
            >
                {icon}
            </span>
            <div className="min-w-0">
                <p className="text-muted-foreground text-xs">{label}</p>
                <p className="mt-0.5 text-2xl leading-none font-semibold tracking-tight tabular-nums">{value}</p>
                <p className="text-muted-foreground mt-1.5 text-xs">{hint}</p>
            </div>
        </Card>
    )
}

export function MonitoringSummary({ overview, loading }: MonitoringSummaryProps) {
    if (loading || !overview) {
        return (
            <div className="grid gap-3 sm:grid-cols-3">
                {["a", "b", "c"].map((key) => (
                    <Skeleton key={key} className="h-[88px] rounded-xl" />
                ))}
            </div>
        )
    }
    const trunksDown = overview.trunks.filter((trunk) => trunk.state === "down").length
    const trunksUp = overview.trunks.filter((trunk) => trunk.state === "up").length
    return (
        <div className="space-y-3">
            {isStale(overview.lastCheckAt) ? (
                <div className={cn("flex items-center gap-2 rounded-xl px-4 py-2.5 text-[13px]", toneClasses.warning)}>
                    <AlertTriangleIcon className="size-4 shrink-0" />
                    {overview.lastCheckAt
                        ? `Sem checagem ${since(overview.lastCheckAt)}. O worker pode estar parado, então os estados abaixo podem estar velhos.`
                        : "Nenhuma checagem ainda. Suba o worker (bun run worker) para monitorar."}
                </div>
            ) : null}
            <div className="grid gap-3 sm:grid-cols-3">
                <Stat
                    icon={
                        trunksDown > 0 ? <AlertTriangleIcon className="size-4" /> : <NetworkIcon className="size-4" />
                    }
                    label="Troncos no ar"
                    value={
                        <>
                            {trunksUp}
                            <span className="text-muted-foreground text-base font-normal">
                                {" "}
                                / {overview.trunks.length}
                            </span>
                        </>
                    }
                    hint={
                        trunksDown > 0 ? (
                            <span className="font-medium text-red-500">{trunksDown} fora do ar</span>
                        ) : (
                            <span className="inline-flex items-center gap-1">
                                <CheckCircle2Icon className="size-3 text-emerald-500" /> todos respondendo
                            </span>
                        )
                    }
                    tone={trunksDown > 0 ? "danger" : undefined}
                />
                <Stat
                    icon={<PhoneIcon className="size-4" />}
                    label="Ramais online"
                    value={overview.extensions.online}
                    hint={`de ${overview.extensions.total} contas com senha`}
                    tone={overview.extensions.online > 0 ? "success" : undefined}
                />
                <Stat
                    icon={<PhoneOffIcon className="size-4" />}
                    label="Ramais offline"
                    value={overview.extensions.offline}
                    hint="sem registro agora"
                />
            </div>
        </div>
    )
}

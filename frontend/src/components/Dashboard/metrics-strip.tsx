// Faixa de números do painel numa linha compacta por célula (rótulo à esquerda, valor à direita): canais ao vivo e o
// resumo do período. O ASR ganha cor de estado quando há chamadas suficientes; a quebra de canais fica no tooltip.
import { Skeleton } from "@/components/ui/skeleton"
import { asrTone, formatDuration, formatMinutes, formatPercent, type MetricTone } from "@/hooks/use-metrics"
import { cn } from "@/lib/utils"
import type { MetricsStripProps } from "./types"

type Cell = { label: string; value: string; hint?: string; live?: boolean; tone?: MetricTone | null }

const toneClass: Record<MetricTone, string> = {
    success: "text-emerald-600 dark:text-emerald-400",
    warning: "text-amber-600 dark:text-amber-400",
    danger: "text-red-600 dark:text-red-400",
}

export function MetricsStrip({ channels, summary, loading }: MetricsStripProps) {
    const totals = summary?.totals
    const split =
        channels?.inbound !== null && channels?.inbound !== undefined && channels.outbound !== null
            ? `${channels.inbound} entrada, ${channels.outbound} saída`
            : undefined
    const cells: Cell[] = [
        { label: "Canais agora", value: channels ? String(channels.total) : "-", hint: split, live: true },
        { label: "Tentativas", value: String(totals?.attempts ?? 0), hint: `${totals?.answered ?? 0} atendidas` },
        {
            label: "ASR",
            value: formatPercent(totals?.asr ?? 0),
            hint: "Taxa de atendimento",
            tone: asrTone(totals?.asr ?? 0, totals?.attempts ?? 0),
        },
        { label: "ACD", value: formatDuration(totals?.acdSeconds ?? 0), hint: "Duração média das atendidas" },
        { label: "Minutos", value: formatMinutes(totals?.minutes ?? 0), hint: "Minutos das atendidas" },
    ]

    return (
        <dl className="bg-card/40 [&>div]:bg-background grid grid-cols-2 gap-px overflow-hidden rounded-xl border sm:grid-cols-3 lg:grid-cols-5 [&>div:last-child]:col-span-2 lg:[&>div:last-child]:col-span-1">
            {cells.map((cell) => (
                <div key={cell.label} title={cell.hint} className="flex items-baseline justify-between gap-3 px-4 py-3">
                    <dt className="text-muted-foreground flex items-center gap-1.5 text-xs">
                        {cell.live ? (
                            <span className="bg-primary size-1.5 animate-pulse rounded-full motion-reduce:animate-none" />
                        ) : null}
                        {cell.label}
                    </dt>
                    {loading ? (
                        <Skeleton className="h-5 w-12" />
                    ) : (
                        <dd
                            className={cn(
                                "text-lg font-semibold tracking-tight tabular-nums",
                                cell.tone && toneClass[cell.tone],
                            )}
                        >
                            {cell.value}
                        </dd>
                    )}
                </div>
            ))}
        </dl>
    )
}

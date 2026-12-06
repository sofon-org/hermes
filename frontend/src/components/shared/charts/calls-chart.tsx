// Gráfico de linhas: chamadas atendidas (laranja, com degradê) e com falha (vermelho) por hora ou dia.
import { PhoneIcon } from "lucide-react"
import { useTranslation } from "react-i18next"
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import { Skeleton } from "@/components/ui/skeleton"
import type { CdrTimeseries } from "@/hooks/use-cdr-timeseries"
import { currentLocale } from "@/lib/locale"
import { DEFAULT_TIME_ZONE } from "@/lib/time-zone"

const dateFormat = (bucket: CdrTimeseries["bucket"], withDate: boolean) =>
    new Intl.DateTimeFormat(currentLocale(), {
        timeZone: DEFAULT_TIME_ZONE,
        ...(bucket === "hour" ? { hour: "2-digit", minute: "2-digit" } : { day: "2-digit", month: "2-digit" }),
        ...(withDate && bucket === "hour" ? { day: "2-digit", month: "2-digit" } : {}),
    })

const axisTick = { fill: "var(--muted-foreground)", fontSize: 11 }

function CallsChart({ series, loading }: { series: CdrTimeseries | null; loading: boolean }) {
    const { t } = useTranslation("dashboard")
    if (loading && !series) return <Skeleton className="h-56 w-full rounded-lg" />
    if (!series || series.points.length === 0)
        return (
            <div className="text-muted-foreground flex h-56 flex-col items-center justify-center gap-2 text-[13px]">
                <PhoneIcon className="size-5" />
                {t("chart.empty")}
            </div>
        )
    const tick = dateFormat(series.bucket, false)
    const full = dateFormat(series.bucket, true)
    const data = series.points.map((point) => ({ ...point, time: new Date(point.at).getTime() }))
    return (
        <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data} margin={{ top: 4, right: 8, bottom: 0, left: -20 }}>
                    <defs>
                        <linearGradient id="calls-answered" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="var(--chart-3)" stopOpacity={0.35} />
                            <stop offset="100%" stopColor="var(--chart-3)" stopOpacity={0} />
                        </linearGradient>
                    </defs>
                    <CartesianGrid vertical={false} stroke="var(--border)" />
                    <XAxis
                        dataKey="time"
                        tickFormatter={(value: number) => tick.format(value)}
                        tickLine={false}
                        axisLine={false}
                        tick={axisTick}
                        minTickGap={24}
                    />
                    <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={axisTick} />
                    <Tooltip
                        cursor={{ stroke: "var(--border)" }}
                        labelFormatter={(value) => full.format(Number(value))}
                        formatter={(value, name) => [
                            value,
                            name === "answered" ? t("chart.answered") : t("chart.failed"),
                        ]}
                        contentStyle={{
                            background: "var(--popover)",
                            border: "1px solid var(--border)",
                            borderRadius: 8,
                            fontSize: 12,
                        }}
                        labelStyle={{ color: "var(--muted-foreground)" }}
                        itemStyle={{ color: "var(--foreground)" }}
                    />
                    <Area
                        type="monotone"
                        dataKey="answered"
                        stroke="var(--chart-3)"
                        strokeWidth={2}
                        fill="url(#calls-answered)"
                        dot={false}
                        isAnimationActive={false}
                    />
                    <Area
                        type="monotone"
                        dataKey="failed"
                        stroke="oklch(0.6 0.22 27)"
                        strokeWidth={2}
                        fill="none"
                        dot={false}
                        isAnimationActive={false}
                    />
                </AreaChart>
            </ResponsiveContainer>
        </div>
    )
}

// Cartão com título e legenda, usado no painel e na tela de CDR.
export function CallsChartCard({ series, loading }: { series: CdrTimeseries | null; loading: boolean }) {
    const { t } = useTranslation("dashboard")
    return (
        <section className="bg-card/40 overflow-hidden rounded-xl border">
            <header className="flex items-center justify-between border-b px-4 py-2.5">
                <h2 className="text-[13px] font-medium">
                    {series?.bucket === "day" ? t("chart.perDay") : t("chart.perHour")}
                </h2>
                <div className="text-muted-foreground flex items-center gap-3 text-xs">
                    <span className="flex items-center gap-1.5">
                        <span className="size-2 rounded-full" style={{ background: "var(--chart-3)" }} />{" "}
                        {t("chart.answered")}
                    </span>
                    <span className="flex items-center gap-1.5">
                        <span className="size-2 rounded-full" style={{ background: "oklch(0.6 0.22 27)" }} />{" "}
                        {t("chart.failed")}
                    </span>
                </div>
            </header>
            <div className="p-4">
                <CallsChart series={series} loading={loading} />
            </div>
        </section>
    )
}

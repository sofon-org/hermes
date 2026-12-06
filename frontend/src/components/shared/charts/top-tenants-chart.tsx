// Barras horizontais das 5 empresas que mais chamaram: atendidas (laranja) e com falha (vermelho) empilhadas.
import { BuildingIcon } from "lucide-react"
import { useTranslation } from "react-i18next"
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import { Skeleton } from "@/components/ui/skeleton"
import type { TopTenant } from "@/hooks/use-cdr-top-tenants"
import { formatNumber } from "@/lib/locale"

const axisTick = { fill: "var(--muted-foreground)", fontSize: 11 }
const FAILED_COLOR = "oklch(0.6 0.22 27)"
const NAME_MAX = 14

// nome longo vira reticências no eixo (o tooltip mostra o nome inteiro)
const shortName = (name: string) => (name.length > NAME_MAX ? `${name.slice(0, NAME_MAX - 1)}…` : name)

function TopTenantsChart({ tenants, loading }: { tenants: TopTenant[] | null; loading: boolean }) {
    const { t } = useTranslation("dashboard")
    if (loading && !tenants) return <Skeleton className="h-56 w-full rounded-lg" />
    if (!tenants || tenants.length === 0)
        return (
            <div className="text-muted-foreground flex h-56 flex-col items-center justify-center gap-2 text-[13px]">
                <BuildingIcon className="size-5" />
                {t("topTenants.empty")}
            </div>
        )
    return (
        <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
                <BarChart
                    data={tenants}
                    layout="vertical"
                    margin={{ top: 4, right: 12, bottom: 0, left: 0 }}
                    barSize={16}
                >
                    <CartesianGrid horizontal={false} stroke="var(--border)" />
                    <XAxis type="number" allowDecimals={false} tickLine={false} axisLine={false} tick={axisTick} />
                    <YAxis
                        type="category"
                        dataKey="name"
                        width={104}
                        tickLine={false}
                        axisLine={false}
                        tick={axisTick}
                        tickFormatter={shortName}
                    />
                    <Tooltip
                        cursor={{ fill: "var(--muted)", opacity: 0.4 }}
                        labelFormatter={(value) => String(value)}
                        formatter={(value, name) => [
                            formatNumber(Number(value)),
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
                    <Bar dataKey="answered" stackId="calls" fill="var(--chart-3)" isAnimationActive={false} />
                    <Bar
                        dataKey="failed"
                        stackId="calls"
                        fill={FAILED_COLOR}
                        radius={[0, 4, 4, 0]}
                        isAnimationActive={false}
                    />
                </BarChart>
            </ResponsiveContainer>
        </div>
    )
}

export function TopTenantsChartCard({ tenants, loading }: { tenants: TopTenant[] | null; loading: boolean }) {
    const { t } = useTranslation("dashboard")
    return (
        <section className="bg-card/40 overflow-hidden rounded-xl border">
            <header className="flex items-center justify-between border-b px-4 py-2.5">
                <h2 className="text-[13px] font-medium">{t("topTenants.title")}</h2>
                <div className="text-muted-foreground flex items-center gap-3 text-xs">
                    <span className="flex items-center gap-1.5">
                        <span className="size-2 rounded-full" style={{ background: "var(--chart-3)" }} />
                        {t("chart.answered")}
                    </span>
                    <span className="flex items-center gap-1.5">
                        <span className="size-2 rounded-full" style={{ background: FAILED_COLOR }} />
                        {t("chart.failed")}
                    </span>
                </div>
            </header>
            <div className="p-4">
                <TopTenantsChart tenants={tenants} loading={loading} />
            </div>
        </section>
    )
}

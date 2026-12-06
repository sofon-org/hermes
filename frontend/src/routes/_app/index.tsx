// Painel inicial: o que está quebrado agora, os números do período, as chamadas recentes e, ao lado, o que falta montar
// (enquanto falta algo) ou o estado das operadoras (quando tudo está montado).
import { createFileRoute } from "@tanstack/react-router"
import { useState } from "react"
import { useTranslation } from "react-i18next"
import { CdrDetailSheet } from "@/components/Cdrs/cdr-detail-sheet"
import { AttentionBanner } from "@/components/Dashboard/attention-banner"
import { MetricsStrip } from "@/components/Dashboard/metrics-strip"
import { OperatorsPanel } from "@/components/Dashboard/operators-panel"
import { RecentCalls } from "@/components/Dashboard/recent-calls"
import { SetupChecklist } from "@/components/Dashboard/setup-checklist"
import { SummaryPeriodSelect } from "@/components/Dashboard/summary-period-select"
import { SummaryTables } from "@/components/Dashboard/summary-tables"
import { CallsChartCard } from "@/components/shared/charts/calls-chart"
import { TopTenantsChartCard } from "@/components/shared/charts/top-tenants-chart"
import { PageHeader } from "@/components/shared/layout/page-header"
import { useCdrTimeseries } from "@/hooks/use-cdr-timeseries"
import { useCdrTopTenants } from "@/hooks/use-cdr-top-tenants"
import { type Cdr, useCdrLookups } from "@/hooks/use-cdrs"
import { findRecentFailures, useOperatorHealth, useRecentCalls, useSetupChecklist } from "@/hooks/use-dashboard"
import { findAttention, periodRange, SUMMARY_REFRESH_MS, useChannels, useMetricsSummary } from "@/hooks/use-metrics"
import { findTrunksDown, useMonitoringOverview } from "@/hooks/use-monitoring"

export const Route = createFileRoute("/_app/")({ component: DashboardPage })

function DashboardPage() {
    const { t } = useTranslation("dashboard")
    const channels = useChannels()
    const metrics = useMetricsSummary()
    const recent = useRecentCalls()
    const lookups = useCdrLookups()
    const timeseries = useCdrTimeseries(() => periodRange(metrics.period), {
        key: metrics.period,
        refetchInterval: SUMMARY_REFRESH_MS,
    })
    const topTenants = useCdrTopTenants(() => periodRange(metrics.period), {
        key: metrics.period,
        refetchInterval: SUMMARY_REFRESH_MS,
    })
    const [selected, setSelected] = useState<Cdr | null>(null)
    const setup = useSetupChecklist()
    const monitoring = useMonitoringOverview()
    const operators = useOperatorHealth(metrics.summary, monitoring.overview)

    const issues = [
        ...findTrunksDown(monitoring.overview),
        ...findRecentFailures(recent.calls),
        ...findAttention(metrics.summary),
    ]
    const setupDone = setup.steps.length > 0 && setup.steps.every((step) => step.done)

    return (
        <div className="space-y-5">
            <PageHeader
                className="pb-0"
                title={t("page.title")}
                description={t("page.description")}
                actions={<SummaryPeriodSelect period={metrics.period} onPeriodChange={metrics.setPeriod} />}
            />
            {setupDone ? null : <SetupChecklist steps={setup.steps} loading={setup.loading} />}
            <AttentionBanner issues={issues} ready={!metrics.loading && !recent.loading} />
            <MetricsStrip
                channels={channels.channels}
                summary={metrics.summary}
                loading={metrics.loading || channels.loading}
            />
            <div className="grid gap-4 lg:grid-cols-[2fr_1fr]">
                <CallsChartCard series={timeseries.series} loading={timeseries.loading} />
                <TopTenantsChartCard tenants={topTenants.tenants} loading={topTenants.loading} />
            </div>
            {setupDone ? (
                <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
                    <RecentCalls calls={recent.calls} loading={recent.loading} onSelect={setSelected} />
                    <OperatorsPanel operators={operators.operators} loading={operators.loading} />
                </div>
            ) : (
                <RecentCalls calls={recent.calls} loading={recent.loading} onSelect={setSelected} />
            )}
            <SummaryTables summary={metrics.summary} loading={metrics.loading} />
            <CdrDetailSheet
                cdr={selected}
                onClose={() => setSelected(null)}
                tenantNames={lookups.tenantNames}
                tenantZones={lookups.tenantZones}
                trunkNames={lookups.trunkNames}
            />
        </div>
    )
}

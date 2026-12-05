// Painel inicial: o que está quebrado agora, os números do período, as chamadas recentes e, ao lado, o que falta montar
// (enquanto falta algo) ou o estado das operadoras (quando tudo está montado).
import { createFileRoute } from "@tanstack/react-router"
import { useState } from "react"
import { CdrDetailSheet } from "@/components/Cdrs/cdr-detail-sheet"
import { AttentionBanner } from "@/components/Dashboard/attention-banner"
import { MetricsStrip } from "@/components/Dashboard/metrics-strip"
import { OperatorsPanel } from "@/components/Dashboard/operators-panel"
import { RecentCalls } from "@/components/Dashboard/recent-calls"
import { SetupChecklist } from "@/components/Dashboard/setup-checklist"
import { SummaryPeriodSelect } from "@/components/Dashboard/summary-period-select"
import { SummaryTables } from "@/components/Dashboard/summary-tables"
import { PageHeader } from "@/components/shared/layout/page-header"
import { type Cdr, useCdrLookups } from "@/hooks/use-cdrs"
import { findRecentFailures, useOperatorHealth, useRecentCalls, useSetupChecklist } from "@/hooks/use-dashboard"
import { findAttention, useChannels, useMetricsSummary } from "@/hooks/use-metrics"
import { findTrunksDown, useMonitoringOverview } from "@/hooks/use-monitoring"

export const Route = createFileRoute("/_app/")({ component: DashboardPage })

function DashboardPage() {
    const channels = useChannels()
    const metrics = useMetricsSummary()
    const recent = useRecentCalls()
    const lookups = useCdrLookups()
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
                title="Painel"
                description="O que está acontecendo na operação agora"
                actions={<SummaryPeriodSelect period={metrics.period} onPeriodChange={metrics.setPeriod} />}
            />
            <AttentionBanner issues={issues} ready={!metrics.loading && !recent.loading} />
            <MetricsStrip
                channels={channels.channels}
                summary={metrics.summary}
                loading={metrics.loading || channels.loading}
            />
            <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
                <RecentCalls calls={recent.calls} loading={recent.loading} onSelect={setSelected} />
                {setupDone ? (
                    <OperatorsPanel operators={operators.operators} loading={operators.loading} />
                ) : (
                    <SetupChecklist steps={setup.steps} loading={setup.loading} />
                )}
            </div>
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

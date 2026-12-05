// Props dos componentes do painel inicial.
import type { Cdr } from "@/hooks/use-cdrs"
import type { OperatorHealth, SetupStep } from "@/hooks/use-dashboard"
import type { AttentionIssue, ChannelsResponse, MetricsSummary, SummaryPeriod } from "@/hooks/use-metrics"

export type MetricsStripProps = {
    channels: ChannelsResponse["channels"] | null
    summary: MetricsSummary | null
    loading: boolean
}

// ready = os dados já chegaram (sem ele o painel não afirma que está tudo certo)
export type AttentionBannerProps = { issues: AttentionIssue[]; ready: boolean }

export type RecentCallsProps = { calls: Cdr[]; loading: boolean; onSelect: (cdr: Cdr) => void }

export type SetupChecklistProps = { steps: SetupStep[]; loading: boolean }

export type OperatorsPanelProps = { operators: OperatorHealth[]; loading: boolean }

export type SummaryTablesProps = { summary: MetricsSummary | null; loading: boolean }

export type SummaryPeriodSelectProps = { period: SummaryPeriod; onPeriodChange: (period: SummaryPeriod) => void }

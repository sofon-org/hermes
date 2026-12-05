// Seletor do período do resumo (hoje, 24 horas, 7 dias).
import { FilterSelect } from "@/components/shared/pickers/filter-select"
import { summaryPeriodLabels } from "@/hooks/use-metrics"
import type { SummaryPeriodSelectProps } from "./types"

export function SummaryPeriodSelect({ period, onPeriodChange }: SummaryPeriodSelectProps) {
    return (
        <FilterSelect
            label="Período do resumo"
            value={period}
            onValueChange={onPeriodChange}
            items={summaryPeriodLabels}
            className="w-48"
        />
    )
}

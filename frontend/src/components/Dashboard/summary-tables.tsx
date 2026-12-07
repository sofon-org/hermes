// Resumo do período por direção, por operadora e por código SIP.
import { useState } from "react"
import { useTranslation } from "react-i18next"
import { PaginationBar } from "@/components/shared/layout/pagination-bar"
import { TableSkeletonRows } from "@/components/shared/feedback/table-skeleton-rows"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { cdrDirectionLabels, cdrReasonLabel } from "@/hooks/use-cdrs"
import { formatDuration, formatMinutes, formatPercent, type MetricsTotals } from "@/hooks/use-metrics"
import { slicePage } from "@/lib/pagination"
import type { SummaryTablesProps } from "./types"

const TRUNK_PAGE_SIZE = 10

type TotalsRow = MetricsTotals & { key: string; label: string }

function TotalsTable({
    title,
    firstColumn,
    rows,
    loading,
    pageSize,
}: {
    title: string
    firstColumn: string
    rows: TotalsRow[]
    loading: boolean
    pageSize?: number
}) {
    const { t } = useTranslation("dashboard")
    const [page, setPage] = useState(1)
    const { current, visible } = slicePage(rows, page, pageSize ?? Math.max(1, rows.length))
    return (
        <section className="space-y-2">
            <h2 className="text-[13px] font-medium">{title}</h2>
            <div>
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>{firstColumn}</TableHead>
                            <TableHead className="text-right">{t("summary.attempts")}</TableHead>
                            <TableHead className="text-right">{t("summary.answered")}</TableHead>
                            <TableHead className="text-right">{t("summary.asr")}</TableHead>
                            <TableHead className="text-right">{t("summary.acd")}</TableHead>
                            <TableHead className="text-right">{t("summary.minutes")}</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {loading ? (
                            <TableSkeletonRows columns={6} rows={3} />
                        ) : rows.length === 0 ? (
                            <TableRow>
                                <TableCell colSpan={6} className="text-muted-foreground text-center">
                                    {t("summary.empty")}
                                </TableCell>
                            </TableRow>
                        ) : (
                            visible.map((row) => (
                                <TableRow key={row.key}>
                                    <TableCell className="font-medium">{row.label}</TableCell>
                                    <TableCell className="text-right tabular-nums">{row.attempts}</TableCell>
                                    <TableCell className="text-right tabular-nums">{row.answered}</TableCell>
                                    <TableCell className="text-right tabular-nums">{formatPercent(row.asr)}</TableCell>
                                    <TableCell className="text-right tabular-nums">
                                        {formatDuration(row.acdSeconds)}
                                    </TableCell>
                                    <TableCell className="text-right tabular-nums">
                                        {formatMinutes(row.minutes)}
                                    </TableCell>
                                </TableRow>
                            ))
                        )}
                    </TableBody>
                </Table>
            </div>
            {pageSize && rows.length > pageSize ? (
                <PaginationBar total={rows.length} limit={pageSize} page={current} onPageChange={setPage} />
            ) : null}
        </section>
    )
}

export function SummaryTables({ summary, loading }: SummaryTablesProps) {
    const { t } = useTranslation("dashboard")
    const byDirection = (summary?.byDirection ?? []).map((row) => ({
        ...row,
        key: row.direction,
        label: cdrDirectionLabels[row.direction] ?? row.direction,
    }))
    const byTrunk = (summary?.byTrunk ?? []).map((row) => ({
        ...row,
        key: row.trunkId,
        label: row.trunkName ?? t("summary.trunkRemoved"),
    }))
    const bySipCode = summary?.bySipCode ?? []

    return (
        <div className="space-y-5">
            <TotalsTable
                title={t("summary.byDirection")}
                firstColumn={t("summary.direction")}
                rows={byDirection}
                loading={loading}
            />
            <TotalsTable
                title={t("summary.byTrunk")}
                firstColumn={t("summary.trunk")}
                rows={byTrunk}
                loading={loading}
                pageSize={TRUNK_PAGE_SIZE}
            />
            <section className="space-y-2">
                <h2 className="text-[13px] font-medium">{t("summary.bySip")}</h2>
                <div>
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>{t("summary.sip")}</TableHead>
                                <TableHead>{t("summary.q850")}</TableHead>
                                <TableHead>{t("summary.reason")}</TableHead>
                                <TableHead className="text-right">{t("summary.calls")}</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {loading ? (
                                <TableSkeletonRows columns={4} rows={3} />
                            ) : bySipCode.length === 0 ? (
                                <TableRow>
                                    <TableCell colSpan={4} className="text-muted-foreground text-center">
                                        {t("summary.empty")}
                                    </TableCell>
                                </TableRow>
                            ) : (
                                bySipCode.map((row) => (
                                    <TableRow key={`${row.sipCode}-${row.q850Cause ?? "none"}`}>
                                        <TableCell className="font-mono text-xs">{row.sipCode}</TableCell>
                                        <TableCell>{row.q850Cause ?? "-"}</TableCell>
                                        <TableCell className="text-muted-foreground">
                                            {cdrReasonLabel(row.sipCode, row.q850Cause) ??
                                                (row.sipCode === 200 ? t("summary.answeredReason") : "-")}
                                        </TableCell>
                                        <TableCell className="text-right tabular-nums">{row.calls}</TableCell>
                                    </TableRow>
                                ))
                            )}
                        </TableBody>
                    </Table>
                </div>
            </section>
        </div>
    )
}

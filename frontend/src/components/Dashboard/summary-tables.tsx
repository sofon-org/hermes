// Resumo do período por direção, por operadora e por código SIP.
import { TableSkeletonRows } from "@/components/shared/feedback/table-skeleton-rows"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { cdrDirectionLabels, cdrReasonLabel } from "@/hooks/use-cdrs"
import { formatDuration, formatMinutes, formatPercent, type MetricsTotals } from "@/hooks/use-metrics"
import type { SummaryTablesProps } from "./types"

type TotalsRow = MetricsTotals & { key: string; label: string }

function TotalsTable({
    title,
    firstColumn,
    rows,
    loading,
}: {
    title: string
    firstColumn: string
    rows: TotalsRow[]
    loading: boolean
}) {
    return (
        <section className="space-y-2">
            <h2 className="text-[13px] font-medium">{title}</h2>
            <div>
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>{firstColumn}</TableHead>
                            <TableHead className="text-right">Tentativas</TableHead>
                            <TableHead className="text-right">Atendidas</TableHead>
                            <TableHead className="text-right">ASR</TableHead>
                            <TableHead className="text-right">ACD</TableHead>
                            <TableHead className="text-right">Minutos</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {loading ? (
                            <TableSkeletonRows columns={6} rows={3} />
                        ) : rows.length === 0 ? (
                            <TableRow>
                                <TableCell colSpan={6} className="text-muted-foreground text-center">
                                    Sem chamadas no período
                                </TableCell>
                            </TableRow>
                        ) : (
                            rows.map((row) => (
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
        </section>
    )
}

export function SummaryTables({ summary, loading }: SummaryTablesProps) {
    const byDirection = (summary?.byDirection ?? []).map((row) => ({
        ...row,
        key: row.direction,
        label: cdrDirectionLabels[row.direction] ?? row.direction,
    }))
    const byTrunk = (summary?.byTrunk ?? []).map((row) => ({
        ...row,
        key: row.trunkId,
        label: row.trunkName ?? row.trunkId,
    }))
    const bySipCode = summary?.bySipCode ?? []

    return (
        <div className="space-y-5">
            <TotalsTable title="Por direção" firstColumn="Direção" rows={byDirection} loading={loading} />
            <TotalsTable title="Por operadora" firstColumn="Operadora" rows={byTrunk} loading={loading} />
            <section className="space-y-2">
                <h2 className="text-[13px] font-medium">Por código SIP</h2>
                <div>
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>SIP</TableHead>
                                <TableHead>Causa Q.850</TableHead>
                                <TableHead>Motivo</TableHead>
                                <TableHead className="text-right">Chamadas</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {loading ? (
                                <TableSkeletonRows columns={4} rows={3} />
                            ) : bySipCode.length === 0 ? (
                                <TableRow>
                                    <TableCell colSpan={4} className="text-muted-foreground text-center">
                                        Sem chamadas no período
                                    </TableCell>
                                </TableRow>
                            ) : (
                                bySipCode.map((row) => (
                                    <TableRow key={`${row.sipCode}-${row.q850Cause ?? "none"}`}>
                                        <TableCell className="font-mono text-xs">{row.sipCode}</TableCell>
                                        <TableCell>{row.q850Cause ?? "-"}</TableCell>
                                        <TableCell className="text-muted-foreground">
                                            {cdrReasonLabel(row.sipCode, row.q850Cause) ??
                                                (row.sipCode === 200 ? "Atendida" : "-")}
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

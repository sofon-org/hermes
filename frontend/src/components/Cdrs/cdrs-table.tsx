// Tabela de CDRs (presentacional): início, direção, origem, destino, tenant, tronco, duração, resultado e motivo SIP/Q.850.
import { PhoneCallIcon } from "lucide-react"
import { ToneBadge } from "@/components/shared/badges/tone-badge"
import { Hint } from "@/components/shared/feedback/hint"
import { TableEmpty } from "@/components/shared/feedback/table-empty"
import { TableSkeletonRows } from "@/components/shared/feedback/table-skeleton-rows"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { cdrDirectionLabels, cdrReasonLabel, isCdrAnswered } from "@/hooks/use-cdrs"
import { formatDuration } from "@/hooks/use-metrics"
import { billingLabel, formatCost } from "@/hooks/use-trunk-rates"
import { formatCdrTime } from "@/lib/format-datetime"
import type { CdrsTableProps } from "./types"

const COLUMNS = 12

// Detalhe do custo estimado: tarifa que casou com o destino (prefixo mais longo) e a regra de cobrança.
const rateBreakdown = (rate: NonNullable<CdrsTableProps["cdrs"][number]["appliedRate"]>) =>
    `Tarifa ${rate.prefix}: ${formatCost(rate.costPerMinute)}/min, cobrança ${billingLabel(rate.minSeconds, rate.incrementSeconds)}${
        rate.connectionFee > 0 ? `, mais ${formatCost(rate.connectionFee)} por discagem` : ""
    }`

export function CdrsTable({
    onSelect,
    cdrs,
    loading,
    hasFilters,
    tenantNames,
    tenantZones,
    trunkNames,
}: CdrsTableProps) {
    if (!loading && cdrs.length === 0) {
        return (
            <TableEmpty
                icon={PhoneCallIcon}
                title="Nenhuma chamada no período"
                hasFilters={hasFilters}
                emptyHint="Não houve chamadas entre o início e o fim escolhidos."
            />
        )
    }

    return (
        <Table>
            <TableHeader>
                <TableRow>
                    <TableHead>Início</TableHead>
                    <TableHead>Direção</TableHead>
                    <TableHead>Origem</TableHead>
                    <TableHead>Destino</TableHead>
                    <TableHead>Tenant</TableHead>
                    <TableHead>Tronco</TableHead>
                    <TableHead>Duração</TableHead>
                    <TableHead>
                        <Hint label="Custo estimado pela tarifa atual do tronco. Se a tarifa mudar, o valor das chamadas antigas muda junto.">
                            <span className="cursor-help">Custo est.</span>
                        </Hint>
                    </TableHead>
                    <TableHead>Resultado</TableHead>
                    <TableHead>SIP</TableHead>
                    <TableHead>Causa Q.850</TableHead>
                    <TableHead>IP que recusou</TableHead>
                </TableRow>
            </TableHeader>
            <TableBody>
                {loading ? (
                    <TableSkeletonRows columns={COLUMNS} rows={8} />
                ) : (
                    cdrs.map((cdr) => {
                        const answered = isCdrAnswered(cdr)
                        const reason = cdrReasonLabel(cdr.sipCode, cdr.q850Cause)
                        return (
                            <TableRow key={cdr.id} className="cursor-pointer" onClick={() => onSelect(cdr)}>
                                <TableCell className="whitespace-nowrap">
                                    {formatCdrTime(cdr.startedAt, cdr.tenantId, tenantZones)}
                                </TableCell>
                                <TableCell>{cdrDirectionLabels[cdr.direction]}</TableCell>
                                <TableCell className="font-mono text-xs">{cdr.src ?? "-"}</TableCell>
                                <TableCell className="font-mono text-xs">{cdr.dst ?? "-"}</TableCell>
                                <TableCell>{cdr.tenantId ? (tenantNames.get(cdr.tenantId) ?? "-") : "-"}</TableCell>
                                <TableCell>{cdr.trunkId ? (trunkNames.get(cdr.trunkId) ?? "-") : "-"}</TableCell>
                                <TableCell className="font-mono text-xs">{formatDuration(cdr.duration)}</TableCell>
                                <Hint label={cdr.appliedRate ? rateBreakdown(cdr.appliedRate) : undefined}>
                                    <TableCell className="font-mono text-xs">{formatCost(cdr.estimatedCost)}</TableCell>
                                </Hint>
                                <TableCell>
                                    <ToneBadge tone={answered ? "success" : "danger"}>
                                        {answered ? "Atendida" : "Falha"}
                                    </ToneBadge>
                                </TableCell>
                                <TableCell className="font-mono text-xs">{cdr.sipCode}</TableCell>
                                <TableCell className="text-muted-foreground">
                                    {cdr.q850Cause === null ? "-" : `${cdr.q850Cause}${reason ? ` · ${reason}` : ""}`}
                                </TableCell>
                                <TableCell className="font-mono text-xs">{cdr.rejectIp ?? "-"}</TableCell>
                            </TableRow>
                        )
                    })
                )}
            </TableBody>
        </Table>
    )
}

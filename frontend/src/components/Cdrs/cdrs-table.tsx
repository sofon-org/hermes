// Tabela de CDRs (presentacional): início, direção, origem, destino, tenant, tronco, duração, resultado e motivo SIP/Q.850.

import type { TFunction } from "i18next"
import { PhoneCallIcon } from "lucide-react"
import { useTranslation } from "react-i18next"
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
const rateBreakdown = (rate: NonNullable<CdrsTableProps["cdrs"][number]["appliedRate"]>, t: TFunction<"cdrs">) =>
    t("table.rateBreakdown", {
        prefix: rate.prefix,
        cost: formatCost(rate.costPerMinute),
        billing: billingLabel(rate.minSeconds, rate.incrementSeconds),
    }) + (rate.connectionFee > 0 ? t("table.rateConnectionFee", { fee: formatCost(rate.connectionFee) }) : "")

export function CdrsTable({
    onSelect,
    cdrs,
    loading,
    hasFilters,
    tenantNames,
    tenantZones,
    trunkNames,
}: CdrsTableProps) {
    const { t } = useTranslation("cdrs")
    if (!loading && cdrs.length === 0) {
        return (
            <TableEmpty
                icon={PhoneCallIcon}
                title={t("table.emptyTitle")}
                hasFilters={hasFilters}
                emptyHint={t("table.emptyHint")}
            />
        )
    }

    return (
        <Table>
            <TableHeader>
                <TableRow>
                    <TableHead>{t("table.start")}</TableHead>
                    <TableHead>{t("table.direction")}</TableHead>
                    <TableHead>{t("table.source")}</TableHead>
                    <TableHead>{t("table.destination")}</TableHead>
                    <TableHead>{t("table.tenant")}</TableHead>
                    <TableHead>{t("table.trunk")}</TableHead>
                    <TableHead>{t("table.duration")}</TableHead>
                    <TableHead>
                        <Hint label={t("table.estimatedCostHint")}>
                            <span className="cursor-help">{t("table.estimatedCostShort")}</span>
                        </Hint>
                    </TableHead>
                    <TableHead>{t("table.result")}</TableHead>
                    <TableHead>{t("table.sip")}</TableHead>
                    <TableHead>{t("table.q850")}</TableHead>
                    <TableHead>{t("table.rejectIp")}</TableHead>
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
                                <Hint label={cdr.appliedRate ? rateBreakdown(cdr.appliedRate, t) : undefined}>
                                    <TableCell className="font-mono text-xs">{formatCost(cdr.estimatedCost)}</TableCell>
                                </Hint>
                                <TableCell>
                                    <ToneBadge tone={answered ? "success" : "danger"}>
                                        {answered ? t("result.answered") : t("result.failed")}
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

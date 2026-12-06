// Tabela de tarifas (presentacional): prefixo, custo por minuto e por discagem em R$, cobrança (mínimo/incremento) e menu de ações.
import { TagsIcon } from "lucide-react"
import { useTranslation } from "react-i18next"
import { TableEmpty } from "@/components/shared/feedback/table-empty"
import { TableSkeletonRows } from "@/components/shared/feedback/table-skeleton-rows"
import { RowActions } from "@/components/shared/layout/row-actions"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { billingLabel, formatCost } from "@/hooks/use-trunk-rates"
import type { TrunkRatesTableProps } from "./types"

export function TrunkRatesTable({ rates, loading, hasFilters, onEdit, onDelete }: TrunkRatesTableProps) {
    const { t } = useTranslation("rates")
    if (!loading && rates.length === 0) {
        return (
            <TableEmpty
                icon={TagsIcon}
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
                    <TableHead>{t("table.prefix")}</TableHead>
                    <TableHead>{t("table.costPerMinute")}</TableHead>
                    <TableHead>{t("table.connectionFee")}</TableHead>
                    <TableHead>{t("table.billing")}</TableHead>
                    <TableHead className="w-10" />
                </TableRow>
            </TableHeader>
            <TableBody>
                {loading ? (
                    <TableSkeletonRows columns={5} rows={6} />
                ) : (
                    rates.map((rate) => (
                        <TableRow key={rate.id}>
                            <TableCell className="font-mono text-xs">{rate.prefix}</TableCell>
                            <TableCell className="font-mono text-xs">{formatCost(rate.costPerMinute)}</TableCell>
                            <TableCell className="font-mono text-xs">{formatCost(rate.connectionFee)}</TableCell>
                            <TableCell className="text-muted-foreground">
                                {billingLabel(rate.minSeconds, rate.incrementSeconds)}
                            </TableCell>
                            <TableCell>
                                <RowActions
                                    label={t("table.rowLabel", { prefix: rate.prefix })}
                                    onEdit={() => onEdit(rate)}
                                    onDelete={() => onDelete(rate)}
                                />
                            </TableCell>
                        </TableRow>
                    ))
                )}
            </TableBody>
        </Table>
    )
}

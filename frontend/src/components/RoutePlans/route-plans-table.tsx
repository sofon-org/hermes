// Tabela de planos de rota (presentacional): nome com link para o detalhe e menu de ações.
import { Link } from "@tanstack/react-router"
import { RouteIcon } from "lucide-react"
import { useTranslation } from "react-i18next"
import { TableEmpty } from "@/components/shared/feedback/table-empty"
import { TableSkeletonRows } from "@/components/shared/feedback/table-skeleton-rows"
import { RowActions } from "@/components/shared/layout/row-actions"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import type { RoutePlansTableProps } from "./types"

export function RoutePlansTable({ plans, loading, hasFilters, onEdit, onDelete }: RoutePlansTableProps) {
    const { t } = useTranslation("routePlans")
    if (!loading && plans.length === 0) {
        return (
            <TableEmpty
                icon={RouteIcon}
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
                    <TableHead>{t("table.name")}</TableHead>
                    <TableHead className="w-10" />
                </TableRow>
            </TableHeader>
            <TableBody>
                {loading ? (
                    <TableSkeletonRows columns={2} rows={5} />
                ) : (
                    plans.map((plan) => (
                        <TableRow key={plan.id}>
                            <TableCell className="font-medium">
                                <Link
                                    to="/route-plans/$planId"
                                    params={{ planId: plan.id }}
                                    className="hover:underline"
                                >
                                    {plan.name}
                                </Link>
                            </TableCell>
                            <TableCell>
                                <RowActions
                                    label={plan.name}
                                    onEdit={() => onEdit(plan)}
                                    onDelete={() => onDelete(plan)}
                                />
                            </TableCell>
                        </TableRow>
                    ))
                )}
            </TableBody>
        </Table>
    )
}

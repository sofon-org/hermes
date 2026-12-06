// Tabela das rotas de um plano (presentacional): nome, prefixo, grupo de tronco, prioridade e menu de ações.
import { RouteIcon } from "lucide-react"
import { useTranslation } from "react-i18next"
import { TableEmpty } from "@/components/shared/feedback/table-empty"
import { TableSkeletonRows } from "@/components/shared/feedback/table-skeleton-rows"
import { RowActions } from "@/components/shared/layout/row-actions"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import type { OutboundRoutesTableProps } from "./types"

export function OutboundRoutesTable({ routes, groupNames, loading, onEdit, onDelete }: OutboundRoutesTableProps) {
    const { t } = useTranslation("routePlans")
    if (!loading && routes.length === 0) {
        return (
            <TableEmpty
                icon={RouteIcon}
                title={t("routes.emptyTitle")}
                hasFilters={false}
                emptyHint={t("routes.emptyHint")}
            />
        )
    }

    return (
        <Table>
            <TableHeader>
                <TableRow>
                    <TableHead>{t("routes.name")}</TableHead>
                    <TableHead>{t("routes.prefix")}</TableHead>
                    <TableHead>{t("routes.group")}</TableHead>
                    <TableHead>{t("routes.priority")}</TableHead>
                    <TableHead className="w-10" />
                </TableRow>
            </TableHeader>
            <TableBody>
                {loading ? (
                    <TableSkeletonRows columns={5} rows={4} />
                ) : (
                    routes.map((route) => (
                        <TableRow key={route.id}>
                            <TableCell className="font-medium">{route.name}</TableCell>
                            <TableCell className="font-mono text-xs">{route.prefix || t("routes.anyNumber")}</TableCell>
                            <TableCell>{groupNames[route.trunkGroupId] ?? t("routes.removedGroup")}</TableCell>
                            <TableCell className="tabular-nums">{route.priority}</TableCell>
                            <TableCell>
                                <RowActions
                                    label={route.name}
                                    onEdit={() => onEdit(route)}
                                    onDelete={() => onDelete(route)}
                                />
                            </TableCell>
                        </TableRow>
                    ))
                )}
            </TableBody>
        </Table>
    )
}

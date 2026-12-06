// Tabela de grupos de tronco (presentacional): nome, ordenação, troncos na ordem de failover e menu de ações.
import { LayersIcon } from "lucide-react"
import { useTranslation } from "react-i18next"
import { TableEmpty } from "@/components/shared/feedback/table-empty"
import { TableSkeletonRows } from "@/components/shared/feedback/table-skeleton-rows"
import { RowActions } from "@/components/shared/layout/row-actions"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import type { TrunkGroupsTableProps } from "./types"

export function TrunkGroupsTable({ groups, loading, hasFilters, onEdit, onDelete }: TrunkGroupsTableProps) {
    const { t } = useTranslation("trunkGroups")
    if (!loading && groups.length === 0) {
        return (
            <TableEmpty
                icon={LayersIcon}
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
                    <TableHead>{t("table.ordering")}</TableHead>
                    <TableHead>{t("table.trunks")}</TableHead>
                    <TableHead className="w-10" />
                </TableRow>
            </TableHeader>
            <TableBody>
                {loading ? (
                    <TableSkeletonRows columns={4} rows={5} />
                ) : (
                    groups.map((group) => (
                        <TableRow key={group.id}>
                            <TableCell className="font-medium">{group.name}</TableCell>
                            <TableCell>{t(`ordering.${group.ordering}`)}</TableCell>
                            <TableCell className="text-muted-foreground">
                                {[...group.trunks]
                                    .sort((a, b) => a.position - b.position)
                                    .map((trunk, index) => `${index + 1}. ${trunk.name}`)
                                    .join("  ")}
                            </TableCell>
                            <TableCell>
                                <RowActions
                                    label={group.name}
                                    onEdit={() => onEdit(group)}
                                    onDelete={() => onDelete(group)}
                                />
                            </TableCell>
                        </TableRow>
                    ))
                )}
            </TableBody>
        </Table>
    )
}

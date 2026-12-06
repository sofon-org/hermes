// Tabela de destinos bloqueados (presentacional): prefixo, descrição, data e ação de desbloquear.
import { BanIcon } from "lucide-react"
import { useTranslation } from "react-i18next"
import { TableEmpty } from "@/components/shared/feedback/table-empty"
import { TableSkeletonRows } from "@/components/shared/feedback/table-skeleton-rows"
import { RowActions } from "@/components/shared/layout/row-actions"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { formatDate } from "@/lib/format-datetime"
import type { BlockedDestinationsTableProps } from "./types"

export function BlockedDestinationsTable({
    destinations,
    loading,
    hasFilters,
    onDelete,
}: BlockedDestinationsTableProps) {
    const { t } = useTranslation("blockedDestinations")
    if (!loading && destinations.length === 0) {
        return (
            <TableEmpty
                icon={BanIcon}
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
                    <TableHead>{t("table.description")}</TableHead>
                    <TableHead>{t("table.blockedAt")}</TableHead>
                    <TableHead className="w-10" />
                </TableRow>
            </TableHeader>
            <TableBody>
                {loading ? (
                    <TableSkeletonRows columns={4} rows={5} />
                ) : (
                    destinations.map((destination) => (
                        <TableRow key={destination.id}>
                            <TableCell className="font-mono text-xs">{destination.prefix}</TableCell>
                            <TableCell className="font-medium">{destination.description}</TableCell>
                            <TableCell className="text-muted-foreground">{formatDate(destination.createdAt)}</TableCell>
                            <TableCell>
                                <RowActions label={destination.prefix} onDelete={() => onDelete(destination)} />
                            </TableCell>
                        </TableRow>
                    ))
                )}
            </TableBody>
        </Table>
    )
}

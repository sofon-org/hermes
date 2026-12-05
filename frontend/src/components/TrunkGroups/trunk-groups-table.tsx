// Tabela de grupos de tronco (presentacional): nome, ordenação, troncos na ordem de failover e menu de ações.
import { LayersIcon } from "lucide-react"
import { TableEmpty } from "@/components/shared/feedback/table-empty"
import { TableSkeletonRows } from "@/components/shared/feedback/table-skeleton-rows"
import { RowActions } from "@/components/shared/layout/row-actions"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { trunkGroupOrderingLabels } from "@/hooks/use-trunk-groups"
import type { TrunkGroupsTableProps } from "./types"

export function TrunkGroupsTable({ groups, loading, hasFilters, onEdit, onDelete }: TrunkGroupsTableProps) {
    if (!loading && groups.length === 0) {
        return (
            <TableEmpty
                icon={LayersIcon}
                title="Nenhum grupo encontrado"
                hasFilters={hasFilters}
                emptyHint="Crie o primeiro grupo de troncos."
            />
        )
    }

    return (
        <Table>
            <TableHeader>
                <TableRow>
                    <TableHead>Nome</TableHead>
                    <TableHead>Ordenação</TableHead>
                    <TableHead>Troncos (ordem de tentativa)</TableHead>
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
                            <TableCell>{trunkGroupOrderingLabels[group.ordering]}</TableCell>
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

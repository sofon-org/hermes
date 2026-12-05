// Tabela de destinos bloqueados (presentacional): prefixo, descrição, data e ação de desbloquear.
import { BanIcon } from "lucide-react"
import { TableEmpty } from "@/components/shared/feedback/table-empty"
import { TableSkeletonRows } from "@/components/shared/feedback/table-skeleton-rows"
import { RowActions } from "@/components/shared/layout/row-actions"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import type { BlockedDestinationsTableProps } from "./types"

export function BlockedDestinationsTable({
    destinations,
    loading,
    hasFilters,
    onDelete,
}: BlockedDestinationsTableProps) {
    if (!loading && destinations.length === 0) {
        return (
            <TableEmpty
                icon={BanIcon}
                title="Nenhum destino bloqueado"
                hasFilters={hasFilters}
                emptyHint="Bloqueie um prefixo para nenhuma chamada sair para ele."
            />
        )
    }

    return (
        <Table>
            <TableHeader>
                <TableRow>
                    <TableHead>Prefixo</TableHead>
                    <TableHead>Descrição</TableHead>
                    <TableHead>Bloqueado em</TableHead>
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
                            <TableCell className="text-muted-foreground">
                                {new Date(destination.createdAt).toLocaleDateString("pt-BR")}
                            </TableCell>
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

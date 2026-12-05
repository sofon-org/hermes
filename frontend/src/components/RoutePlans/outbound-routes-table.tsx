// Tabela das rotas de um plano (presentacional): nome, prefixo, grupo de tronco, prioridade e menu de ações.
import { RouteIcon } from "lucide-react"
import { TableEmpty } from "@/components/shared/feedback/table-empty"
import { TableSkeletonRows } from "@/components/shared/feedback/table-skeleton-rows"
import { RowActions } from "@/components/shared/layout/row-actions"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import type { OutboundRoutesTableProps } from "./types"

export function OutboundRoutesTable({ routes, groupNames, loading, onEdit, onDelete }: OutboundRoutesTableProps) {
    if (!loading && routes.length === 0) {
        return (
            <TableEmpty
                icon={RouteIcon}
                title="Nenhuma rota neste plano"
                hasFilters={false}
                emptyHint="Sem rota, nenhuma chamada de saída deste plano completa."
            />
        )
    }

    return (
        <Table>
            <TableHeader>
                <TableRow>
                    <TableHead>Nome</TableHead>
                    <TableHead>Prefixo</TableHead>
                    <TableHead>Grupo de tronco</TableHead>
                    <TableHead>Prioridade</TableHead>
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
                            <TableCell className="font-mono text-xs">{route.prefix || "(qualquer número)"}</TableCell>
                            <TableCell>{groupNames[route.trunkGroupId] ?? "Grupo removido"}</TableCell>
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

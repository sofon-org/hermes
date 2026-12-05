// Tabela de planos de rota (presentacional): nome com link para o detalhe e menu de ações.
import { Link } from "@tanstack/react-router"
import { RouteIcon } from "lucide-react"
import { TableEmpty } from "@/components/shared/feedback/table-empty"
import { TableSkeletonRows } from "@/components/shared/feedback/table-skeleton-rows"
import { RowActions } from "@/components/shared/layout/row-actions"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import type { RoutePlansTableProps } from "./types"

export function RoutePlansTable({ plans, loading, hasFilters, onEdit, onDelete }: RoutePlansTableProps) {
    if (!loading && plans.length === 0) {
        return (
            <TableEmpty
                icon={RouteIcon}
                title="Nenhum plano encontrado"
                hasFilters={hasFilters}
                emptyHint="Crie o primeiro plano de rotas."
            />
        )
    }

    return (
        <Table>
            <TableHeader>
                <TableRow>
                    <TableHead>Nome</TableHead>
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

// Tabela de tarifas (presentacional): prefixo, custo por minuto e por discagem em R$, cobrança (mínimo/incremento) e menu de ações.
import { TagsIcon } from "lucide-react"
import { TableEmpty } from "@/components/shared/feedback/table-empty"
import { TableSkeletonRows } from "@/components/shared/feedback/table-skeleton-rows"
import { RowActions } from "@/components/shared/layout/row-actions"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { billingLabel, formatCost } from "@/hooks/use-trunk-rates"
import type { TrunkRatesTableProps } from "./types"

export function TrunkRatesTable({ rates, loading, hasFilters, onEdit, onDelete }: TrunkRatesTableProps) {
    if (!loading && rates.length === 0) {
        return (
            <TableEmpty
                icon={TagsIcon}
                title="Nenhuma tarifa encontrada"
                hasFilters={hasFilters}
                emptyHint="Sem tarifa, o tronco vai para o fim da ordem de um grupo por menor custo. Cadastre uma tarifa ou importe um CSV."
            />
        )
    }

    return (
        <Table>
            <TableHeader>
                <TableRow>
                    <TableHead>Prefixo</TableHead>
                    <TableHead>Custo por minuto</TableHead>
                    <TableHead>Por discagem</TableHead>
                    <TableHead>Cobrança (mín/incr)</TableHead>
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
                                    label={`prefixo ${rate.prefix}`}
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

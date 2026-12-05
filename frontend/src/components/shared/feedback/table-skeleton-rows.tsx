// Linhas de carregamento (Skeleton) para as tabelas de listagem.
import { Skeleton } from "@/components/ui/skeleton"
import { TableCell, TableRow } from "@/components/ui/table"

type TableSkeletonRowsProps = { columns: number; rows?: number }

export function TableSkeletonRows({ columns, rows = 4 }: TableSkeletonRowsProps) {
    return Array.from({ length: rows }, (_, row) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: lista estática de placeholders
        <TableRow key={row}>
            {Array.from({ length: columns }, (_, cell) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: lista estática de placeholders
                <TableCell key={cell}>
                    <Skeleton className="h-4 w-full max-w-32" />
                </TableCell>
            ))}
        </TableRow>
    ))
}

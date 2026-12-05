// Rodapé de paginação das listagens (Anterior, página x de y, Próxima) sobre o envelope { total, limit, page }.
import { Button } from "@/components/ui/button"
import { pageCount } from "@/lib/pagination"
import { cn } from "@/lib/utils"

type PaginationBarProps = {
    total: number
    limit: number
    page: number
    onPageChange: (page: number) => void
    // gruda no fim da área de rolagem (diálogos com lista longa): trocar de página sem rolar até o fim
    sticky?: boolean
    disabled?: boolean
    // o total parou de contar no limite (há mais registros): mostra "10.000+" e sugere refinar o filtro
    totalCapped?: boolean
}

export function PaginationBar({ total, limit, page, onPageChange, sticky, disabled, totalCapped }: PaginationBarProps) {
    const pages = pageCount({ total, limit })
    return (
        <div
            className={cn(
                "flex items-center justify-between pt-3 text-xs",
                sticky && "bg-popover sticky bottom-0 z-10 mt-3 border-t pb-1",
            )}
        >
            <span className="text-muted-foreground">
                {total.toLocaleString("pt-BR")}
                {totalCapped ? "+" : ""} {total === 1 ? "registro" : "registros"}
                {totalCapped ? " (refine o filtro ou exporte o CSV para ver tudo)" : ""}
            </span>
            <div className="flex items-center gap-2">
                <Button
                    variant="outline"
                    size="sm"
                    disabled={disabled || page <= 1}
                    onClick={() => onPageChange(page - 1)}
                >
                    Anterior
                </Button>
                <span className="text-muted-foreground select-none">
                    Página {page} de {pages}
                </span>
                <Button
                    variant="outline"
                    size="sm"
                    disabled={disabled || page >= pages}
                    onClick={() => onPageChange(page + 1)}
                >
                    Próxima
                </Button>
            </div>
        </div>
    )
}

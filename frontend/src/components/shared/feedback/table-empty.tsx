// Estado vazio de uma listagem: dica diferente quando há filtro ativo e quando o recurso ainda não tem nenhum registro.
import type { LucideIcon } from "lucide-react"
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"

type TableEmptyProps = { icon: LucideIcon; title: string; hasFilters: boolean; emptyHint: string }

export function TableEmpty({ icon: Icon, title, hasFilters, emptyHint }: TableEmptyProps) {
    return (
        <Empty className="border">
            <EmptyHeader>
                <EmptyMedia variant="icon">
                    <Icon />
                </EmptyMedia>
                <EmptyTitle>{title}</EmptyTitle>
                <EmptyDescription>{hasFilters ? "Ajuste a busca ou os filtros." : emptyHint}</EmptyDescription>
            </EmptyHeader>
        </Empty>
    )
}

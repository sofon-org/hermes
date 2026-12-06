// Estado vazio de uma listagem: dica diferente quando há filtro ativo e quando o recurso ainda não tem nenhum registro.
import type { LucideIcon } from "lucide-react"
import { useTranslation } from "react-i18next"
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"

type TableEmptyProps = { icon: LucideIcon; title: string; hasFilters: boolean; emptyHint: string }

export function TableEmpty({ icon: Icon, title, hasFilters, emptyHint }: TableEmptyProps) {
    const { t } = useTranslation("shared")
    return (
        <Empty className="border">
            <EmptyHeader>
                <EmptyMedia variant="icon">
                    <Icon />
                </EmptyMedia>
                <EmptyTitle>{title}</EmptyTitle>
                <EmptyDescription>{hasFilters ? t("tableEmpty.adjustFilters") : emptyHint}</EmptyDescription>
            </EmptyHeader>
        </Empty>
    )
}

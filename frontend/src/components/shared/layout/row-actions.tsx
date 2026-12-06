// Menu de ações da linha de uma tabela: itens extras (opcionais), Editar e Apagar (vermelho, separado).
import { EllipsisIcon, PencilIcon, Trash2Icon } from "lucide-react"
import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"
import { Button } from "@/components/ui/button"
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

type RowActionsProps = { label: string; onEdit?: () => void; onDelete?: () => void; children?: ReactNode }

export function RowActions({ label, onEdit, onDelete, children }: RowActionsProps) {
    const { t } = useTranslation("shared")
    return (
        <DropdownMenu>
            <DropdownMenuTrigger
                render={<Button variant="ghost" size="icon-sm" aria-label={t("rowActions.label", { label })} />}
            >
                <EllipsisIcon />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
                {children}
                {onEdit ? (
                    <DropdownMenuItem onClick={onEdit}>
                        <PencilIcon />
                        {t("rowActions.edit")}
                    </DropdownMenuItem>
                ) : null}
                {onDelete ? (
                    <>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem variant="destructive" onClick={onDelete}>
                            <Trash2Icon />
                            {t("rowActions.delete")}
                        </DropdownMenuItem>
                    </>
                ) : null}
            </DropdownMenuContent>
        </DropdownMenu>
    )
}

// Menu de ações da linha de uma tabela: itens extras (opcionais), Editar e Apagar (vermelho, separado).
import { EllipsisIcon, PencilIcon, Trash2Icon } from "lucide-react"
import type { ReactNode } from "react"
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
    return (
        <DropdownMenu>
            <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" aria-label={`Ações de ${label}`} />}>
                <EllipsisIcon />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
                {children}
                {onEdit ? (
                    <DropdownMenuItem onClick={onEdit}>
                        <PencilIcon />
                        Editar
                    </DropdownMenuItem>
                ) : null}
                {onDelete ? (
                    <>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem variant="destructive" onClick={onDelete}>
                            <Trash2Icon />
                            Apagar
                        </DropdownMenuItem>
                    </>
                ) : null}
            </DropdownMenuContent>
        </DropdownMenu>
    )
}

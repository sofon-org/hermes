// Confirmação de ação destrutiva (apagar, encerrar). Fecha só depois que `onConfirm` resolver com sucesso.
import { type ReactNode, useState } from "react"
import { useTranslation } from "react-i18next"
import {
    AlertDialog,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"

type ConfirmDeleteDialogProps = {
    open: boolean
    onOpenChange: (open: boolean) => void
    title: string
    description: string
    confirmLabel?: string
    onConfirm: () => Promise<boolean>
    // conteúdo extra entre a descrição e os botões (ex: lista do que será afetado)
    children?: ReactNode
}

export function ConfirmDeleteDialog({
    open,
    onOpenChange,
    title,
    description,
    confirmLabel,
    onConfirm,
    children,
}: ConfirmDeleteDialogProps) {
    const { t } = useTranslation("shared")
    const [busy, setBusy] = useState(false)

    const handleConfirm = async () => {
        setBusy(true)
        try {
            if (await onConfirm()) onOpenChange(false)
        } finally {
            setBusy(false)
        }
    }

    return (
        <AlertDialog open={open} onOpenChange={onOpenChange}>
            <AlertDialogContent className="gap-0">
                <AlertDialogHeader className="border-b-0 pb-4">
                    <AlertDialogTitle>{title}</AlertDialogTitle>
                    <AlertDialogDescription>{description}</AlertDialogDescription>
                </AlertDialogHeader>
                {children}
                <AlertDialogFooter>
                    <AlertDialogCancel disabled={busy}>{t("confirm.cancel")}</AlertDialogCancel>
                    <Button variant="destructive" disabled={busy} onClick={handleConfirm}>
                        {busy ? t("confirm.wait") : (confirmLabel ?? t("confirm.delete"))}
                    </Button>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    )
}

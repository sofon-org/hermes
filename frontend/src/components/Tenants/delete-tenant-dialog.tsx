// Confirmação de apagar tenant: lista os DIDs dele e, se houver, devolve os números ao estoque antes de apagar.

import { InfoIcon } from "lucide-react"
import { useTranslation } from "react-i18next"
import { ConfirmDeleteDialog } from "@/components/shared/dialogs/confirm-delete-dialog"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Skeleton } from "@/components/ui/skeleton"
import { useReleaseDids, useTenantDids } from "@/hooks/use-dids"
import type { DeleteTenantDialogProps } from "./types"

export function DeleteTenantDialog({ tenant, onOpenChange, onDelete }: DeleteTenantDialogProps) {
    const { t } = useTranslation("tenants")
    const { dids, loading } = useTenantDids(tenant?.id ?? null)
    const releaseDids = useReleaseDids()
    const hasDids = dids.length > 0

    const confirm = async () => {
        if (!tenant) return false
        if (hasDids && !(await releaseDids(dids.map((did) => did.id)))) return false
        return onDelete(tenant.id)
    }

    return (
        <ConfirmDeleteDialog
            open={tenant !== null}
            onOpenChange={onOpenChange}
            title={t("delete.title")}
            description={t("delete.description", { name: tenant?.name ?? t("delete.fallbackName") })}
            confirmLabel={hasDids ? t("delete.confirmWithDids") : t("delete.confirm")}
            onConfirm={confirm}
        >
            {loading ? (
                <Skeleton className="my-4 h-16 rounded-lg" />
            ) : hasDids ? (
                <Alert variant="info" className="my-4">
                    <InfoIcon />
                    <AlertTitle>{t("delete.returnToStock", { count: dids.length })}</AlertTitle>
                    <AlertDescription>
                        <ul className="mt-1.5 flex flex-wrap gap-1.5">
                            {dids.map((did) => (
                                <li key={did.id} className="bg-background/60 rounded-full border px-2 py-0.5 font-mono">
                                    {did.number}
                                </li>
                            ))}
                        </ul>
                    </AlertDescription>
                </Alert>
            ) : null}
        </ConfirmDeleteDialog>
    )
}

// Tela de DIDs: listagem paginada com busca e filtros (tenant, estoque), criar, trocar o destino, atribuir, devolver ao
// estoque (com confirmação) e apagar (com confirmação).
import { createFileRoute, useNavigate } from "@tanstack/react-router"
import { PlusIcon } from "lucide-react"
import { useEffect, useState } from "react"
import { useTranslation } from "react-i18next"
import { DidFormDialog } from "@/components/Dids/did-form-dialog"
import { DidsFilters } from "@/components/Dids/dids-filters"
import { DidsTable } from "@/components/Dids/dids-table"
import { ConfirmDeleteDialog } from "@/components/shared/dialogs/confirm-delete-dialog"
import { PageHeader } from "@/components/shared/layout/page-header"
import { PaginationBar } from "@/components/shared/layout/pagination-bar"
import { Button } from "@/components/ui/button"
import { type Did, useDids } from "@/hooks/use-dids"
import { useSipAccountOptions } from "@/hooks/use-sip-accounts"
import { useTenantOptions } from "@/hooks/use-tenants"

// ?new=true (vindo da paleta de comandos) já abre o dialog de criar
export const Route = createFileRoute("/_app/dids")({
    validateSearch: (search: Record<string, unknown>): { new?: true } =>
        search.new === true || search.new === "true" ? { new: true } : {},
    component: DidsPage,
})

function DidsPage() {
    const { t } = useTranslation("dids")
    const dids = useDids()
    const tenants = useTenantOptions()
    const accounts = useSipAccountOptions(dids.tenantId === "all" ? null : dids.tenantId)
    const { new: openNew } = Route.useSearch()
    const navigate = useNavigate({ from: Route.fullPath })
    const [creating, setCreating] = useState(openNew === true)
    useEffect(() => {
        if (openNew) void navigate({ search: {}, replace: true })
    }, [openNew, navigate])
    const [editing, setEditing] = useState<Did | null>(null)
    const [assigning, setAssigning] = useState<Did | null>(null)
    const [releasing, setReleasing] = useState<Did | null>(null)
    const [deleting, setDeleting] = useState<Did | null>(null)

    return (
        <>
            <PageHeader
                title={t("page.title")}
                description={t("page.description")}
                actions={
                    <Button onClick={() => setCreating(true)}>
                        <PlusIcon />
                        {t("page.new")}
                    </Button>
                }
            />
            <DidsFilters
                search={dids.search}
                onSearchChange={dids.setSearch}
                tenantId={dids.tenantId}
                onTenantChange={dids.setTenantId}
                tenantLabels={tenants.labels}
                stock={dids.stock}
                onStockChange={dids.setStock}
            />
            <DidsTable
                dids={dids.dids}
                loading={dids.loading}
                hasFilters={dids.hasFilters}
                tenantLabels={tenants.labels}
                accountLabels={accounts.labels}
                onEdit={setEditing}
                onAssign={setAssigning}
                onRelease={setReleasing}
                onDelete={setDeleting}
            />
            {dids.total > 0 ? (
                <PaginationBar total={dids.total} limit={dids.limit} page={dids.page} onPageChange={dids.setPage} />
            ) : null}

            <DidFormDialog
                open={creating}
                onOpenChange={setCreating}
                did={null}
                defaultTenantId={dids.tenantId === "all" ? "" : dids.tenantId}
                tenantLabels={tenants.labels}
                onCreate={dids.createDid}
            />
            {editing ? (
                <DidFormDialog
                    open
                    onOpenChange={(open) => !open && setEditing(null)}
                    did={editing}
                    tenantLabels={tenants.labels}
                    onUpdate={(form) => dids.updateDid(editing.id, form)}
                />
            ) : null}
            {assigning ? (
                <DidFormDialog
                    open
                    onOpenChange={(open) => !open && setAssigning(null)}
                    did={assigning}
                    tenantLabels={tenants.labels}
                    onUpdate={(form) => dids.assignDid(assigning.id, form)}
                />
            ) : null}
            <ConfirmDeleteDialog
                open={releasing !== null}
                onOpenChange={(open) => !open && setReleasing(null)}
                title={t("releaseDialog.title")}
                description={t("releaseDialog.description", {
                    number: releasing?.number ?? t("releaseDialog.theNumber"),
                })}
                confirmLabel={t("releaseDialog.confirm")}
                onConfirm={() => (releasing ? dids.releaseDid(releasing.id) : Promise.resolve(false))}
            />
            <ConfirmDeleteDialog
                open={deleting !== null}
                onOpenChange={(open) => !open && setDeleting(null)}
                title={t("deleteDialog.title")}
                description={t("deleteDialog.description", { number: deleting?.number ?? "" })}
                onConfirm={() => (deleting ? dids.deleteDid(deleting.id) : Promise.resolve(false))}
            />
        </>
    )
}

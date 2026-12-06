// Tela de Tenants: listagem paginada com busca e status, criar (cadastro guiado), editar, bloquear e apagar.
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router"
import { PlusIcon } from "lucide-react"
import { useEffect, useState } from "react"
import { useTranslation } from "react-i18next"
import { ConfirmDeleteDialog } from "@/components/shared/dialogs/confirm-delete-dialog"
import { PageHeader } from "@/components/shared/layout/page-header"
import { PaginationBar } from "@/components/shared/layout/pagination-bar"
import { DeleteTenantDialog } from "@/components/Tenants/delete-tenant-dialog"
import { TenantFormDialog } from "@/components/Tenants/tenant-form-dialog"
import { TenantsFilters } from "@/components/Tenants/tenants-filters"
import { TenantsTable } from "@/components/Tenants/tenants-table"
import { Button } from "@/components/ui/button"
import { type Tenant, useRoutePlanOptions, useTenants } from "@/hooks/use-tenants"

// ?new=true (links antigos) redireciona para o cadastro guiado em /tenants/new
export const Route = createFileRoute("/_app/tenants/")({
    validateSearch: (search: Record<string, unknown>): { new?: true } =>
        search.new === true || search.new === "true" ? { new: true } : {},
    component: TenantsPage,
})

function TenantsPage() {
    const { t } = useTranslation("tenants")
    const tenants = useTenants()
    const plans = useRoutePlanOptions()
    const { new: openNew } = Route.useSearch()
    const navigate = useNavigate({ from: Route.fullPath })
    // ?new=true (links antigos) leva ao cadastro guiado
    useEffect(() => {
        if (openNew) void navigate({ to: "/tenants/new", replace: true })
    }, [openNew, navigate])
    const [editing, setEditing] = useState<Tenant | null>(null)
    const [deleting, setDeleting] = useState<Tenant | null>(null)
    const [blocking, setBlocking] = useState<Tenant | null>(null)
    const [releasing, setReleasing] = useState<Tenant | null>(null)

    return (
        <>
            <PageHeader
                title={t("list.title")}
                description={t("list.description")}
                actions={
                    <Button render={<Link to="/tenants/new" />}>
                        <PlusIcon />
                        {t("list.newCompany")}
                    </Button>
                }
            />
            <TenantsFilters
                search={tenants.search}
                onSearchChange={tenants.setSearch}
                status={tenants.status}
                onStatusChange={tenants.setStatus}
            />
            <TenantsTable
                tenants={tenants.tenants}
                loading={tenants.loading}
                hasFilters={tenants.hasFilters}
                routePlanLabels={plans.labels}
                onEdit={setEditing}
                onDelete={setDeleting}
                onReleaseUsage={setReleasing}
                // desbloquear volta o serviço e vai direto; bloquear derruba as chamadas novas e pede confirmação
                onToggleStatus={(tenant) =>
                    tenant.status === "active" ? setBlocking(tenant) : tenants.changeTenantStatus(tenant.id, "active")
                }
            />
            {tenants.total > 0 ? (
                <PaginationBar
                    total={tenants.total}
                    limit={tenants.limit}
                    page={tenants.page}
                    onPageChange={tenants.setPage}
                />
            ) : null}

            {editing ? (
                <TenantFormDialog
                    open
                    onOpenChange={(open) => !open && setEditing(null)}
                    tenant={editing}
                    onUpdate={(form) => tenants.updateTenant(editing.id, form)}
                />
            ) : null}
            <ConfirmDeleteDialog
                open={blocking !== null}
                onOpenChange={(open) => !open && setBlocking(null)}
                title={t("list.blockTitle")}
                description={t("list.blockDescription", { name: blocking?.name ?? t("list.blockFallbackName") })}
                confirmLabel={t("list.blockConfirm")}
                onConfirm={() =>
                    blocking ? tenants.changeTenantStatus(blocking.id, "blocked") : Promise.resolve(false)
                }
            />
            <ConfirmDeleteDialog
                open={releasing !== null}
                onOpenChange={(open) => !open && setReleasing(null)}
                title={t("list.releaseTitle")}
                description={t("list.releaseDescription", { name: releasing?.name ?? t("list.blockFallbackName") })}
                confirmLabel={t("list.releaseConfirm")}
                onConfirm={() => (releasing ? tenants.releaseUsage(releasing.id) : Promise.resolve(false))}
            />
            <DeleteTenantDialog
                tenant={deleting}
                onOpenChange={(open) => !open && setDeleting(null)}
                onDelete={tenants.deleteTenant}
            />
        </>
    )
}

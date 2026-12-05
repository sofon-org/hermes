// Tela de Tenants: listagem paginada com busca e status, criar (cadastro guiado), editar, bloquear e apagar.
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router"
import { PlusIcon } from "lucide-react"
import { useEffect, useState } from "react"
import { ConfirmDeleteDialog } from "@/components/shared/dialogs/confirm-delete-dialog"
import { PageHeader } from "@/components/shared/layout/page-header"
import { PaginationBar } from "@/components/shared/layout/pagination-bar"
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

    return (
        <>
            <PageHeader
                title="Tenants"
                description="Empresas clientes do provedor. Abra um tenant para gerenciar as contas SIP."
                actions={
                    <Button render={<Link to="/tenants/new" />}>
                        <PlusIcon />
                        Nova empresa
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
                title="Bloquear tenant"
                description={`Bloquear ${blocking?.name ?? "o tenant"}? Ele deixa de fazer e receber chamadas novas, as em curso continuam e o painel dele perde o acesso. Dá para desbloquear depois.`}
                confirmLabel="Bloquear"
                onConfirm={() =>
                    blocking ? tenants.changeTenantStatus(blocking.id, "blocked") : Promise.resolve(false)
                }
            />
            <ConfirmDeleteDialog
                open={deleting !== null}
                onOpenChange={(open) => !open && setDeleting(null)}
                title="Apagar tenant"
                description={`Apagar ${deleting?.name ?? "o tenant"}? As contas SIP e os usuários vão junto. Tenant com DIDs não pode ser apagado: devolva os números antes.`}
                onConfirm={() => (deleting ? tenants.deleteTenant(deleting.id) : Promise.resolve(false))}
            />
        </>
    )
}

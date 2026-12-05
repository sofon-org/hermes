// Lista de planos de rota: paginada com busca, criar, renomear e apagar. O nome leva ao detalhe com as rotas.
import { createFileRoute } from "@tanstack/react-router"
import { PlusIcon } from "lucide-react"
import { useState } from "react"
import { RoutePlanFormDialog } from "@/components/RoutePlans/route-plan-form-dialog"
import { RoutePlansTable } from "@/components/RoutePlans/route-plans-table"
import { ConfirmDeleteDialog } from "@/components/shared/dialogs/confirm-delete-dialog"
import { PageHeader } from "@/components/shared/layout/page-header"
import { PaginationBar } from "@/components/shared/layout/pagination-bar"
import { SearchInput } from "@/components/shared/pickers/search-input"
import { Button } from "@/components/ui/button"
import { type RoutePlan, useRoutePlans } from "@/hooks/use-route-plans"

export const Route = createFileRoute("/_app/route-plans/")({ component: RoutePlansPage })

function RoutePlansPage() {
    const plans = useRoutePlans()
    const [creating, setCreating] = useState(false)
    const [editing, setEditing] = useState<RoutePlan | null>(null)
    const [deleting, setDeleting] = useState<RoutePlan | null>(null)

    return (
        <>
            <PageHeader
                title="Planos de rota"
                description="Cada tenant usa um plano que define por qual grupo de tronco cada prefixo sai."
                actions={
                    <Button onClick={() => setCreating(true)}>
                        <PlusIcon />
                        Novo plano
                    </Button>
                }
            />
            <div className="flex flex-wrap items-center gap-2 pb-3">
                <SearchInput value={plans.search} onChange={plans.setSearch} placeholder="Buscar por nome" />
            </div>
            <RoutePlansTable
                plans={plans.plans}
                loading={plans.loading}
                hasFilters={plans.hasFilters}
                onEdit={setEditing}
                onDelete={setDeleting}
            />
            {plans.total > 0 ? (
                <PaginationBar total={plans.total} limit={plans.limit} page={plans.page} onPageChange={plans.setPage} />
            ) : null}

            <RoutePlanFormDialog open={creating} onOpenChange={setCreating} plan={null} onCreate={plans.createPlan} />
            {editing ? (
                <RoutePlanFormDialog
                    open
                    onOpenChange={(open) => !open && setEditing(null)}
                    plan={editing}
                    onUpdate={(form) => plans.updatePlan(editing.id, form)}
                />
            ) : null}
            <ConfirmDeleteDialog
                open={deleting !== null}
                onOpenChange={(open) => !open && setDeleting(null)}
                title="Apagar plano"
                description={`Apagar ${deleting?.name ?? "o plano"} e todas as suas rotas? Plano em uso por algum tenant não pode ser apagado.`}
                onConfirm={() => (deleting ? plans.deletePlan(deleting.id) : Promise.resolve(false))}
            />
        </>
    )
}

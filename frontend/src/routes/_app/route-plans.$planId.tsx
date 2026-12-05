// Detalhe de um plano de rota: tabela das rotas do plano com criar, editar e apagar.
import { createFileRoute, Link } from "@tanstack/react-router"
import { ArrowLeftIcon, InfoIcon, PlusIcon } from "lucide-react"
import { useState } from "react"
import { OutboundRouteFormDialog } from "@/components/RoutePlans/outbound-route-form-dialog"
import { OutboundRoutesTable } from "@/components/RoutePlans/outbound-routes-table"
import { ConfirmDeleteDialog } from "@/components/shared/dialogs/confirm-delete-dialog"
import { PageHeader } from "@/components/shared/layout/page-header"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { type OutboundRoute, useOutboundRoutes } from "@/hooks/use-outbound-routes"
import { useRoutePlan } from "@/hooks/use-route-plans"
import { useAllTrunkGroups } from "@/hooks/use-trunk-groups"

export const Route = createFileRoute("/_app/route-plans/$planId")({ component: RoutePlanDetailPage })

function RoutePlanDetailPage() {
    const { planId } = Route.useParams()
    const { plan, loading: planLoading, notFound } = useRoutePlan(planId)
    const routes = useOutboundRoutes(planId)
    const { groups } = useAllTrunkGroups()
    const [creating, setCreating] = useState(false)
    const [editing, setEditing] = useState<OutboundRoute | null>(null)
    const [deleting, setDeleting] = useState<OutboundRoute | null>(null)

    const groupNames = Object.fromEntries(groups.map((group) => [group.id, group.name]))

    return (
        <>
            <Button variant="ghost" size="sm" className="mb-2 -ml-2" render={<Link to="/route-plans" />}>
                <ArrowLeftIcon />
                Planos de rota
            </Button>
            {planLoading ? (
                <Skeleton className="mb-4 h-10 w-64" />
            ) : (
                <PageHeader
                    title={plan?.name ?? (notFound ? "Plano não encontrado" : "Plano de rota")}
                    description="Rotas do plano: prefixo de destino e grupo de tronco por onde sai."
                    actions={
                        plan ? (
                            <Button onClick={() => setCreating(true)}>
                                <PlusIcon />
                                Nova rota
                            </Button>
                        ) : null
                    }
                />
            )}
            <p className="text-muted-foreground mb-3 flex items-start gap-1.5 text-xs">
                <InfoIcon className="mt-0.5 size-3.5 shrink-0" />
                <span>
                    O prefixo mais longo vence. A rota <code className="font-mono">19</code> cobre os números de
                    emergência (190 a 199), que saem como discados.
                </span>
            </p>
            {notFound ? null : (
                <OutboundRoutesTable
                    routes={routes.routes}
                    groupNames={groupNames}
                    loading={routes.loading}
                    onEdit={setEditing}
                    onDelete={setDeleting}
                />
            )}

            <OutboundRouteFormDialog
                open={creating}
                onOpenChange={setCreating}
                route={null}
                onCreate={routes.createRoute}
            />
            {editing ? (
                <OutboundRouteFormDialog
                    open
                    onOpenChange={(open) => !open && setEditing(null)}
                    route={editing}
                    onUpdate={(form) => routes.updateRoute(editing.id, form)}
                />
            ) : null}
            <ConfirmDeleteDialog
                open={deleting !== null}
                onOpenChange={(open) => !open && setDeleting(null)}
                title="Apagar rota"
                description={`Apagar a rota ${deleting?.name ?? ""}? Os números desse prefixo passam a cair na próxima rota que casar.`}
                onConfirm={() => (deleting ? routes.deleteRoute(deleting.id) : Promise.resolve(false))}
            />
        </>
    )
}

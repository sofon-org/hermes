// Detalhe de um plano de rota: tabela das rotas do plano com criar, editar e apagar.
import { createFileRoute, Link } from "@tanstack/react-router"
import { ArrowLeftIcon, InfoIcon, PlusIcon } from "lucide-react"
import { useState } from "react"
import { Trans, useTranslation } from "react-i18next"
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
    const { t } = useTranslation("routePlans")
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
                {t("detail.back")}
            </Button>
            {planLoading ? (
                <Skeleton className="mb-4 h-10 w-64" />
            ) : (
                <PageHeader
                    title={plan?.name ?? (notFound ? t("detail.notFound") : t("detail.fallbackTitle"))}
                    description={t("detail.description")}
                    actions={
                        plan ? (
                            <Button onClick={() => setCreating(true)}>
                                <PlusIcon />
                                {t("detail.newRoute")}
                            </Button>
                        ) : null
                    }
                />
            )}
            <p className="text-muted-foreground mb-3 flex items-start gap-1.5 text-xs">
                <InfoIcon className="mt-0.5 size-3.5 shrink-0" />
                <span>
                    <Trans t={t} i18nKey="detail.hint" components={{ code: <code className="font-mono" /> }} />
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
                title={t("confirm.deleteRouteTitle")}
                description={t("confirm.deleteRouteDescription", { name: deleting?.name ?? "" })}
                onConfirm={() => (deleting ? routes.deleteRoute(deleting.id) : Promise.resolve(false))}
            />
        </>
    )
}

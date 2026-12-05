// Detalhe do tenant: resumo, edição e a lista de contas SIP (criar, editar, bloquear, gerar nova senha e apagar).
import { createFileRoute, Link } from "@tanstack/react-router"
import { ArrowLeftIcon, PencilIcon } from "lucide-react"
import { useState } from "react"
import { SipAccountsSection } from "@/components/SipAccounts/sip-accounts-section"
import { statusTones, ToneBadge } from "@/components/shared/badges/tone-badge"
import { PageHeader } from "@/components/shared/layout/page-header"
import { TenantFormDialog } from "@/components/Tenants/tenant-form-dialog"
import { UsersSection } from "@/components/Users/users-section"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { tenantStatusLabels, useRoutePlanOptions, useTenant, useTenantMutations } from "@/hooks/use-tenants"

export const Route = createFileRoute("/_app/tenants/$tenantId")({ component: TenantDetailPage })

function TenantDetailPage() {
    const { tenantId } = Route.useParams()
    const { tenant, loading, notFound } = useTenant(tenantId)
    const plans = useRoutePlanOptions()
    const { updateTenant } = useTenantMutations()
    const [editingTenant, setEditingTenant] = useState(false)

    return (
        <>
            <Link
                to="/tenants"
                className="text-muted-foreground hover:text-foreground mb-3 inline-flex items-center gap-1 text-xs"
            >
                <ArrowLeftIcon className="size-3.5" />
                Tenants
            </Link>
            {loading ? (
                <div className="flex flex-col gap-2 pb-4">
                    <Skeleton className="h-5 w-48" />
                    <Skeleton className="h-4 w-80" />
                </div>
            ) : notFound || !tenant ? (
                <PageHeader title="Tenant não encontrado" description="Ele pode ter sido apagado." />
            ) : (
                <PageHeader
                    title={tenant.name}
                    description={
                        <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                            <span className="font-mono">{tenant.sipDomain}</span>
                            <span>
                                Canais: {tenant.maxInbound} entrada / {tenant.maxOutbound} saída
                            </span>
                            <span>Plano: {plans.labels[tenant.routePlanId] ?? "-"}</span>
                            {tenant.ixcContractId ? <span>Contrato IXC {tenant.ixcContractId}</span> : null}
                            <ToneBadge tone={statusTones[tenant.status]}>{tenantStatusLabels[tenant.status]}</ToneBadge>
                        </span>
                    }
                    actions={
                        <Button variant="outline" onClick={() => setEditingTenant(true)}>
                            <PencilIcon />
                            Editar tenant
                        </Button>
                    }
                />
            )}

            {tenant ? (
                <>
                    <SipAccountsSection tenantId={tenantId} />
                    <div className="pt-8">
                        <UsersSection tenantId={tenantId} />
                    </div>
                </>
            ) : null}

            {editingTenant && tenant ? (
                <TenantFormDialog
                    open
                    onOpenChange={(open) => !open && setEditingTenant(false)}
                    tenant={tenant}
                    onUpdate={(form) => updateTenant(tenant.id, form)}
                />
            ) : null}
        </>
    )
}

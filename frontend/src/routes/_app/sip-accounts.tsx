// Contas SIP (equipe interna): escolhe a empresa e gerencia as contas dela. `?tenant=<id>` já abre a empresa
// (vem da linha da lista de Tenants).
import { createFileRoute, useNavigate } from "@tanstack/react-router"
import { UserRoundIcon } from "lucide-react"
import { SipAccountsSection } from "@/components/SipAccounts/sip-accounts-section"
import { PageHeader } from "@/components/shared/layout/page-header"
import { FilterCombobox } from "@/components/shared/pickers/filter-combobox"
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { useTenantOptions } from "@/hooks/use-tenants"

export const Route = createFileRoute("/_app/sip-accounts")({
    validateSearch: (search: Record<string, unknown>): { tenant?: string } =>
        typeof search.tenant === "string" && search.tenant ? { tenant: search.tenant } : {},
    component: SipAccountsPage,
})

function SipAccountsPage() {
    const { tenant } = Route.useSearch()
    const navigate = useNavigate({ from: Route.fullPath })
    const tenants = useTenantOptions()

    return (
        <>
            <PageHeader
                title="Contas SIP"
                description="Ramais de cada empresa: criar, bloquear, trocar senha e limites."
                actions={
                    <FilterCombobox
                        label="Escolher empresa"
                        value={tenant ?? ""}
                        onValueChange={(value) => void navigate({ search: value ? { tenant: value } : {} })}
                        items={{ "": "Escolha a empresa", ...tenants.labels }}
                        searchPlaceholder="Buscar empresa..."
                        className="w-64"
                    />
                }
            />
            {tenant ? (
                <SipAccountsSection key={tenant} tenantId={tenant} />
            ) : (
                <Empty className="border">
                    <EmptyHeader>
                        <EmptyMedia variant="icon">
                            <UserRoundIcon />
                        </EmptyMedia>
                        <EmptyTitle>Escolha uma empresa</EmptyTitle>
                        <EmptyDescription>Selecione acima para ver e criar as contas SIP dela.</EmptyDescription>
                    </EmptyHeader>
                </Empty>
            )}
        </>
    )
}

// Usuários do painel (equipe interna): escolhe a empresa e gerencia os usuários dela. `?tenant=<id>` já abre a empresa
// (vem da linha da lista de Tenants).
import { createFileRoute, useNavigate } from "@tanstack/react-router"
import { UsersIcon } from "lucide-react"
import { PageHeader } from "@/components/shared/layout/page-header"
import { FilterCombobox } from "@/components/shared/pickers/filter-combobox"
import { UsersSection } from "@/components/Users/users-section"
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { useTenantOptions } from "@/hooks/use-tenants"

export const Route = createFileRoute("/_app/users")({
    validateSearch: (search: Record<string, unknown>): { tenant?: string } =>
        typeof search.tenant === "string" && search.tenant ? { tenant: search.tenant } : {},
    component: UsersPage,
})

function UsersPage() {
    const { tenant } = Route.useSearch()
    const navigate = useNavigate({ from: Route.fullPath })
    const tenants = useTenantOptions()

    return (
        <>
            <PageHeader
                title="Usuários"
                description="Quem acessa o painel de cada empresa. Crie o administrador e ele cria os demais."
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
                <UsersSection key={tenant} tenantId={tenant} />
            ) : (
                <Empty className="border">
                    <EmptyHeader>
                        <EmptyMedia variant="icon">
                            <UsersIcon />
                        </EmptyMedia>
                        <EmptyTitle>Escolha uma empresa</EmptyTitle>
                        <EmptyDescription>Selecione acima para ver e criar os usuários dela.</EmptyDescription>
                    </EmptyHeader>
                </Empty>
            )}
        </>
    )
}

// Usuários do painel (equipe interna): escolhe a empresa e gerencia os usuários dela. `?tenant=<id>` já abre a empresa
// (vem da linha da lista de Tenants).
import { createFileRoute, useNavigate } from "@tanstack/react-router"
import { UsersIcon } from "lucide-react"
import { useTranslation } from "react-i18next"
import { AnimatedTabs } from "@/components/shared/layout/animated-tabs"
import { PageHeader } from "@/components/shared/layout/page-header"
import { FilterCombobox } from "@/components/shared/pickers/filter-combobox"
import { UsersSection } from "@/components/Users/users-section"
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { useTenantOptions } from "@/hooks/use-tenants"

// Duas abas: usuários por empresa (padrão, `?tenant=<id>` abre a empresa) e administradores do sistema (`?tab=admins`).
export const Route = createFileRoute("/_app/users")({
    validateSearch: (search: Record<string, unknown>): { tab?: "admins"; tenant?: string } =>
        search.tab === "admins"
            ? { tab: "admins" }
            : typeof search.tenant === "string" && search.tenant
              ? { tenant: search.tenant }
              : {},
    component: UsersPage,
})

function UsersPage() {
    const { t } = useTranslation("users")
    const { tenant, tab } = Route.useSearch()
    const navigate = useNavigate({ from: Route.fullPath })
    const tenants = useTenantOptions()

    const main = tab ?? "companies"
    const tabs = [
        { value: "companies", label: t("tabs.companies") },
        { value: "admins", label: t("tabs.admins") },
    ] as const

    return (
        <>
            <PageHeader
                title={t("page.title")}
                description={t(main === "admins" ? "page.adminsDescription" : "page.description")}
                actions={
                    main === "companies" ? (
                        <FilterCombobox
                            label={t("page.chooseTenantLabel")}
                            value={tenant ?? ""}
                            onValueChange={(value) =>
                                void navigate({ search: value ? { tenant: value } : {}, replace: true })
                            }
                            items={{ "": t("page.chooseTenantPlaceholder"), ...tenants.labels }}
                            searchPlaceholder={t("page.searchTenant")}
                            className="w-64"
                        />
                    ) : null
                }
            />
            {/* a aba padrão sai da URL; trocar de aba não empilha histórico */}
            <AnimatedTabs
                value={main}
                onValueChange={(value) =>
                    void navigate({ search: value === "admins" ? { tab: "admins" } : {}, replace: true })
                }
                items={tabs}
                className="gap-4"
            >
                {main === "admins" ? (
                    <UsersSection key="admins" tenantId={null} />
                ) : tenant ? (
                    <UsersSection key={tenant} tenantId={tenant} />
                ) : (
                    <Empty className="border">
                        <EmptyHeader>
                            <EmptyMedia variant="icon">
                                <UsersIcon />
                            </EmptyMedia>
                            <EmptyTitle>{t("page.emptyTitle")}</EmptyTitle>
                            <EmptyDescription>{t("page.emptyDescription")}</EmptyDescription>
                        </EmptyHeader>
                    </Empty>
                )}
            </AnimatedTabs>
        </>
    )
}

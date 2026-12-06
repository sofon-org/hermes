// Contas SIP (equipe interna): escolhe a empresa e gerencia as contas dela. `?tenant=<id>` já abre a empresa
// (vem da linha da lista de Tenants).
import { createFileRoute, useNavigate } from "@tanstack/react-router"
import { UserRoundIcon } from "lucide-react"
import { useTranslation } from "react-i18next"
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
    const { t } = useTranslation("sipAccounts")
    const { tenant } = Route.useSearch()
    const navigate = useNavigate({ from: Route.fullPath })
    const tenants = useTenantOptions()

    return (
        <>
            <PageHeader
                title={t("page.title")}
                description={t("page.description")}
                actions={
                    <FilterCombobox
                        label={t("page.chooseCompany")}
                        value={tenant ?? ""}
                        onValueChange={(value) => void navigate({ search: value ? { tenant: value } : {} })}
                        items={{ "": t("page.chooseCompanyOption"), ...tenants.labels }}
                        searchPlaceholder={t("page.searchCompany")}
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
                        <EmptyTitle>{t("page.emptyTitle")}</EmptyTitle>
                        <EmptyDescription>{t("page.emptyDescription")}</EmptyDescription>
                    </EmptyHeader>
                </Empty>
            )}
        </>
    )
}

// Portal: contas SIP que o usuário pode ver (o admin vê todas as do tenant). Só leitura.
import { createFileRoute } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"
import { PortalSipTable } from "@/components/Portal/portal-tables"
import { SipAccountsFilters } from "@/components/SipAccounts/sip-accounts-filters"
import { PageHeader } from "@/components/shared/layout/page-header"
import { PaginationBar } from "@/components/shared/layout/pagination-bar"
import { useAuth } from "@/hooks/use-auth"
import { useSipAccounts } from "@/hooks/use-sip-accounts"

export const Route = createFileRoute("/_app/portal/")({ component: PortalSipPage })

function PortalSipPage() {
    const { t } = useTranslation("portal")
    const { tenantId } = useAuth()
    const accounts = useSipAccounts(tenantId ?? "", () => undefined)

    return (
        <>
            <PageHeader title={t("sip.title")} description={t("sip.description")} />
            <SipAccountsFilters
                search={accounts.search}
                onSearchChange={accounts.setSearch}
                status={accounts.status}
                onStatusChange={accounts.setStatus}
            />
            <PortalSipTable accounts={accounts.accounts} loading={accounts.loading} hasFilters={accounts.hasFilters} />
            {accounts.total > 0 ? (
                <PaginationBar
                    total={accounts.total}
                    limit={accounts.limit}
                    page={accounts.page}
                    onPageChange={accounts.setPage}
                />
            ) : null}
        </>
    )
}

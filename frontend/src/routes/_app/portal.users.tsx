// Portal: usuários da empresa e o que cada um enxerga. Só o administrador do tenant (usuário comum volta para as contas SIP).
import { createFileRoute, redirect } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"
import { PageHeader } from "@/components/shared/layout/page-header"
import { UsersSection } from "@/components/Users/users-section"
import { loadSession, useAuth } from "@/hooks/use-auth"

export const Route = createFileRoute("/_app/portal/users")({
    beforeLoad: async ({ context }) => {
        const user = await loadSession(context.queryClient)
        if (user?.role !== "admin") throw redirect({ to: "/portal" })
    },
    component: PortalUsersPage,
})

function PortalUsersPage() {
    const { t } = useTranslation("portal")
    const { tenantId } = useAuth()
    return (
        <>
            <PageHeader title={t("users.title")} description={t("users.description")} />
            {tenantId ? <UsersSection tenantId={tenantId} /> : null}
        </>
    )
}

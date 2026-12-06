// Tela de Backup: exportar o banco inteiro cifrado e restaurar num sistema vazio (migração de servidor).
import { createFileRoute } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"
import { BackupPanel } from "@/components/System/backup-panel"
import { PageHeader } from "@/components/shared/layout/page-header"

export const Route = createFileRoute("/_app/system")({ component: SystemPage })

function SystemPage() {
    const { t } = useTranslation("system")
    return (
        <>
            <PageHeader title={t("page.title")} description={t("page.description")} />
            <BackupPanel />
        </>
    )
}

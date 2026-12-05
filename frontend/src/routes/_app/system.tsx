// Tela de Backup: exportar o banco inteiro cifrado e restaurar num sistema vazio (migração de servidor).
import { createFileRoute } from "@tanstack/react-router"
import { BackupPanel } from "@/components/System/backup-panel"
import { PageHeader } from "@/components/shared/layout/page-header"

export const Route = createFileRoute("/_app/system")({ component: SystemPage })

function SystemPage() {
    return (
        <>
            <PageHeader
                title="Backup"
                description="Exporte o sistema inteiro para guardar ou migrar de servidor, e restaure num sistema vazio."
            />
            <BackupPanel />
        </>
    )
}

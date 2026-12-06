// Tela de Destinos bloqueados: listagem com busca, bloquear um prefixo e desbloquear (sem edição).
import { createFileRoute } from "@tanstack/react-router"
import { PlusIcon } from "lucide-react"
import { useState } from "react"
import { useTranslation } from "react-i18next"
import { BlockedDestinationFormDialog } from "@/components/BlockedDestinations/blocked-destination-form-dialog"
import { BlockedDestinationsTable } from "@/components/BlockedDestinations/blocked-destinations-table"
import { ConfirmDeleteDialog } from "@/components/shared/dialogs/confirm-delete-dialog"
import { PageHeader } from "@/components/shared/layout/page-header"
import { PaginationBar } from "@/components/shared/layout/pagination-bar"
import { SearchInput } from "@/components/shared/pickers/search-input"
import { Button } from "@/components/ui/button"
import { type BlockedDestination, useBlockedDestinations } from "@/hooks/use-blocked-destinations"

export const Route = createFileRoute("/_app/blocked-destinations")({ component: BlockedDestinationsPage })

function BlockedDestinationsPage() {
    const { t } = useTranslation("blockedDestinations")
    const blocked = useBlockedDestinations()
    const [creating, setCreating] = useState(false)
    const [deleting, setDeleting] = useState<BlockedDestination | null>(null)

    return (
        <>
            <PageHeader
                title={t("page.title")}
                description={t("page.description")}
                actions={
                    <Button onClick={() => setCreating(true)}>
                        <PlusIcon />
                        {t("page.new")}
                    </Button>
                }
            />
            <div className="flex flex-wrap items-center gap-2 pb-3">
                <SearchInput
                    value={blocked.search}
                    onChange={blocked.setSearch}
                    placeholder={t("page.searchPlaceholder")}
                />
            </div>
            <BlockedDestinationsTable
                destinations={blocked.destinations}
                loading={blocked.loading}
                hasFilters={blocked.hasFilters}
                onDelete={setDeleting}
            />
            {blocked.total > 0 ? (
                <PaginationBar
                    total={blocked.total}
                    limit={blocked.limit}
                    page={blocked.page}
                    onPageChange={blocked.setPage}
                />
            ) : null}

            <BlockedDestinationFormDialog
                open={creating}
                onOpenChange={setCreating}
                onCreate={blocked.createDestination}
            />
            <ConfirmDeleteDialog
                open={deleting !== null}
                onOpenChange={(open) => !open && setDeleting(null)}
                title={t("confirm.unblockTitle")}
                description={t("confirm.unblockDescription", { prefix: deleting?.prefix ?? "" })}
                confirmLabel={t("confirm.unblockConfirm")}
                onConfirm={() => (deleting ? blocked.deleteDestination(deleting.id) : Promise.resolve(false))}
            />
        </>
    )
}

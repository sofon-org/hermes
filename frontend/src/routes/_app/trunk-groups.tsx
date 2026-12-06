// Tela de Grupos de tronco: listagem paginada com busca, criar, editar e apagar.
import { createFileRoute } from "@tanstack/react-router"
import { PlusIcon } from "lucide-react"
import { useState } from "react"
import { useTranslation } from "react-i18next"
import { ConfirmDeleteDialog } from "@/components/shared/dialogs/confirm-delete-dialog"
import { PageHeader } from "@/components/shared/layout/page-header"
import { PaginationBar } from "@/components/shared/layout/pagination-bar"
import { SearchInput } from "@/components/shared/pickers/search-input"
import { TrunkGroupFormDialog } from "@/components/TrunkGroups/trunk-group-form-dialog"
import { TrunkGroupsTable } from "@/components/TrunkGroups/trunk-groups-table"
import { Button } from "@/components/ui/button"
import { type TrunkGroup, useTrunkGroups } from "@/hooks/use-trunk-groups"

export const Route = createFileRoute("/_app/trunk-groups")({ component: TrunkGroupsPage })

function TrunkGroupsPage() {
    const { t } = useTranslation("trunkGroups")
    const groups = useTrunkGroups()
    const [creating, setCreating] = useState(false)
    const [editing, setEditing] = useState<TrunkGroup | null>(null)
    const [deleting, setDeleting] = useState<TrunkGroup | null>(null)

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
                    value={groups.search}
                    onChange={groups.setSearch}
                    placeholder={t("page.searchPlaceholder")}
                />
            </div>
            <TrunkGroupsTable
                groups={groups.groups}
                loading={groups.loading}
                hasFilters={groups.hasFilters}
                onEdit={setEditing}
                onDelete={setDeleting}
            />
            {groups.total > 0 ? (
                <PaginationBar
                    total={groups.total}
                    limit={groups.limit}
                    page={groups.page}
                    onPageChange={groups.setPage}
                />
            ) : null}

            <TrunkGroupFormDialog
                open={creating}
                onOpenChange={setCreating}
                group={null}
                onCreate={groups.createGroup}
            />
            {editing ? (
                <TrunkGroupFormDialog
                    open
                    onOpenChange={(open) => !open && setEditing(null)}
                    group={editing}
                    onUpdate={(form) => groups.updateGroup(editing.id, form)}
                />
            ) : null}
            <ConfirmDeleteDialog
                open={deleting !== null}
                onOpenChange={(open) => !open && setDeleting(null)}
                title={t("confirm.deleteTitle")}
                description={t("confirm.deleteDescription", {
                    name: deleting?.name ?? t("confirm.deleteFallbackName"),
                })}
                onConfirm={() => (deleting ? groups.deleteGroup(deleting.id) : Promise.resolve(false))}
            />
        </>
    )
}

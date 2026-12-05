// Tela de Troncos: listagem paginada com busca e status, criar, editar, inativar e apagar.
import { createFileRoute, useNavigate } from "@tanstack/react-router"
import { PlusIcon } from "lucide-react"
import { useEffect, useState } from "react"
import { ConfirmDeleteDialog } from "@/components/shared/dialogs/confirm-delete-dialog"
import { PageHeader } from "@/components/shared/layout/page-header"
import { PaginationBar } from "@/components/shared/layout/pagination-bar"
import { TrunkFormDialog } from "@/components/Trunks/trunk-form-dialog"
import { TrunksFilters } from "@/components/Trunks/trunks-filters"
import { TrunksTable } from "@/components/Trunks/trunks-table"
import { Button } from "@/components/ui/button"
import { type Trunk, useTrunks } from "@/hooks/use-trunks"

// ?new=true (vindo da paleta de comandos) já abre o dialog de criar
export const Route = createFileRoute("/_app/trunks/")({
    validateSearch: (search: Record<string, unknown>): { new?: true } =>
        search.new === true || search.new === "true" ? { new: true } : {},
    component: TrunksPage,
})

function TrunksPage() {
    const trunks = useTrunks()
    const { new: openNew } = Route.useSearch()
    const navigate = useNavigate({ from: Route.fullPath })
    const [creating, setCreating] = useState(openNew === true)
    useEffect(() => {
        if (openNew) void navigate({ search: {}, replace: true })
    }, [openNew, navigate])
    const [editing, setEditing] = useState<Trunk | null>(null)
    const [deleting, setDeleting] = useState<Trunk | null>(null)
    const [disabling, setDisabling] = useState<Trunk | null>(null)

    return (
        <>
            <PageHeader
                title="Troncos"
                description="Operadoras por onde as chamadas saem e chegam."
                actions={
                    <Button onClick={() => setCreating(true)}>
                        <PlusIcon />
                        Novo tronco
                    </Button>
                }
            />
            <TrunksFilters
                search={trunks.search}
                onSearchChange={trunks.setSearch}
                status={trunks.status}
                onStatusChange={trunks.setStatus}
            />
            <TrunksTable
                trunks={trunks.trunks}
                loading={trunks.loading}
                hasFilters={trunks.hasFilters}
                onEdit={setEditing}
                onDelete={setDeleting}
                // ativar vai direto; inativar tira a operadora das rotas e pede confirmação
                onToggleStatus={(trunk) =>
                    trunk.status === "active" ? setDisabling(trunk) : trunks.changeTrunkStatus(trunk.id, "active")
                }
            />
            {trunks.total > 0 ? (
                <PaginationBar
                    total={trunks.total}
                    limit={trunks.limit}
                    page={trunks.page}
                    onPageChange={trunks.setPage}
                />
            ) : null}

            <TrunkFormDialog open={creating} onOpenChange={setCreating} trunk={null} onCreate={trunks.createTrunk} />
            {editing ? (
                <TrunkFormDialog
                    open
                    onOpenChange={(open) => !open && setEditing(null)}
                    trunk={editing}
                    onUpdate={(form) => trunks.updateTrunk(editing.id, form)}
                />
            ) : null}
            <ConfirmDeleteDialog
                open={disabling !== null}
                onOpenChange={(open) => !open && setDisabling(null)}
                title="Inativar tronco"
                description={`Inativar ${disabling?.name ?? "o tronco"}? Ele sai dos grupos de tronco e deixa de receber e enviar chamadas. Dá para ativar depois.`}
                confirmLabel="Inativar"
                onConfirm={() =>
                    disabling ? trunks.changeTrunkStatus(disabling.id, "inactive") : Promise.resolve(false)
                }
            />
            <ConfirmDeleteDialog
                open={deleting !== null}
                onOpenChange={(open) => !open && setDeleting(null)}
                title="Apagar tronco"
                description={`Apagar ${deleting?.name ?? "o tronco"}? Tronco que está em um grupo não pode ser apagado: tire-o do grupo antes ou inative.`}
                onConfirm={() => (deleting ? trunks.deleteTrunk(deleting.id) : Promise.resolve(false))}
            />
        </>
    )
}

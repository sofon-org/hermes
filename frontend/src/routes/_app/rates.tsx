// Tarifas: escolhe a operadora e mostra a tabela de tarifas (custo por minuto por prefixo) com criar, editar, apagar e importar CSV.
import { createFileRoute, useNavigate } from "@tanstack/react-router"
import { PlusIcon, UploadIcon } from "lucide-react"
import { useState } from "react"
import { ConfirmDeleteDialog } from "@/components/shared/dialogs/confirm-delete-dialog"
import { PageHeader } from "@/components/shared/layout/page-header"
import { PaginationBar } from "@/components/shared/layout/pagination-bar"
import { FilterCombobox } from "@/components/shared/pickers/filter-combobox"
import { SearchInput } from "@/components/shared/pickers/search-input"
import { TrunkRateFormDialog } from "@/components/TrunkRates/trunk-rate-form-dialog"
import { TrunkRatesImportDialog } from "@/components/TrunkRates/trunk-rates-import-dialog"
import { TrunkRatesTable } from "@/components/TrunkRates/trunk-rates-table"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { useAllTrunks } from "@/hooks/use-trunk-groups"
import { type TrunkRate, useTrunkDetail, useTrunkRates } from "@/hooks/use-trunk-rates"

export const Route = createFileRoute("/_app/rates")({
    validateSearch: (search: Record<string, unknown>): { trunk?: string } =>
        typeof search.trunk === "string" && search.trunk ? { trunk: search.trunk } : {},
    component: RatesPage,
})

function RatesPage() {
    const { trunk: selected } = Route.useSearch()
    const navigate = useNavigate({ from: Route.fullPath })
    const { trunks, loading: loadingTrunks } = useAllTrunks()
    // sem ?trunk= abre o primeiro tronco da lista
    const trunkId = selected ?? trunks[0]?.id ?? ""
    const trunkItems = Object.fromEntries(trunks.map((item) => [item.id, item.name]))
    const { notFound } = useTrunkDetail(trunkId)
    const rates = useTrunkRates(trunkId)
    const [creating, setCreating] = useState(false)
    const [importing, setImporting] = useState(false)
    const [editing, setEditing] = useState<TrunkRate | null>(null)
    const [deleting, setDeleting] = useState<TrunkRate | null>(null)

    return (
        <>
            <PageHeader
                title="Tarifas"
                description="Custo por minuto de cada operadora por prefixo. O grupo em Menor custo usa isso para ordenar."
                actions={
                    trunkId ? (
                        <>
                            <Button variant="outline" onClick={() => setImporting(true)}>
                                <UploadIcon />
                                Importar CSV
                            </Button>
                            <Button onClick={() => setCreating(true)}>
                                <PlusIcon />
                                Nova tarifa
                            </Button>
                        </>
                    ) : undefined
                }
            />
            {loadingTrunks ? (
                <Skeleton className="h-9 w-full max-w-sm" />
            ) : !trunkId ? (
                <p className="text-muted-foreground text-sm">Cadastre um tronco para definir tarifas.</p>
            ) : notFound ? (
                <p className="text-muted-foreground text-sm">Tronco não encontrado. Ele pode ter sido apagado.</p>
            ) : (
                <>
                    <div className="flex flex-wrap items-center gap-2 pb-3">
                        <SearchInput value={rates.search} onChange={rates.setSearch} placeholder="Buscar por prefixo" />
                        <FilterCombobox
                            label="Operadora"
                            searchPlaceholder="Buscar operadora..."
                            className="w-56"
                            items={trunkItems}
                            value={trunkId}
                            onValueChange={(value) => void navigate({ search: { trunk: value }, replace: true })}
                        />
                    </div>
                    <TrunkRatesTable
                        rates={rates.rates}
                        loading={rates.loading}
                        hasFilters={rates.hasFilters}
                        onEdit={setEditing}
                        onDelete={setDeleting}
                    />
                    {rates.total > 0 ? (
                        <PaginationBar
                            total={rates.total}
                            limit={rates.limit}
                            page={rates.page}
                            onPageChange={rates.setPage}
                        />
                    ) : null}
                </>
            )}

            <TrunkRateFormDialog open={creating} onOpenChange={setCreating} rate={null} onCreate={rates.createRate} />
            {editing ? (
                <TrunkRateFormDialog
                    open
                    onOpenChange={(open) => !open && setEditing(null)}
                    rate={editing}
                    onUpdate={(form) => rates.updateRate(editing.id, form)}
                />
            ) : null}
            {importing ? (
                <TrunkRatesImportDialog open onOpenChange={setImporting} onImport={rates.importRates} />
            ) : null}
            <ConfirmDeleteDialog
                open={deleting !== null}
                onOpenChange={(open) => !open && setDeleting(null)}
                title="Apagar tarifa"
                description={`Apagar a tarifa do prefixo ${deleting?.prefix ?? ""}? Destinos com esse prefixo passam a usar a tarifa mais curta que casar, ou ficam sem custo.`}
                onConfirm={() => (deleting ? rates.deleteRate(deleting.id) : Promise.resolve(false))}
            />
        </>
    )
}

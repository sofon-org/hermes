// Barra de filtros da listagem de troncos: busca por nome e status.
import { FilterSelect } from "@/components/shared/pickers/filter-select"
import { SearchInput } from "@/components/shared/pickers/search-input"
import { trunkStatusFilterLabels } from "@/hooks/use-trunks"
import type { TrunksFiltersProps } from "./types"

export function TrunksFilters({ search, onSearchChange, status, onStatusChange }: TrunksFiltersProps) {
    return (
        <div className="flex flex-wrap items-center gap-2 pb-3">
            <SearchInput value={search} onChange={onSearchChange} placeholder="Buscar por nome" />
            <FilterSelect
                label="Filtrar por status"
                value={status}
                onValueChange={onStatusChange}
                items={trunkStatusFilterLabels}
            />
        </div>
    )
}

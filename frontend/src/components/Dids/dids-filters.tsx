// Barra de filtros da listagem de DIDs: busca por número, tenant e estoque.
import { FilterCombobox } from "@/components/shared/pickers/filter-combobox"
import { FilterSelect } from "@/components/shared/pickers/filter-select"
import { SearchInput } from "@/components/shared/pickers/search-input"
import { didStockFilterLabels } from "@/hooks/use-dids"
import type { DidsFiltersProps } from "./types"

export function DidsFilters({
    search,
    onSearchChange,
    tenantId,
    onTenantChange,
    tenantLabels,
    stock,
    onStockChange,
}: DidsFiltersProps) {
    return (
        <div className="flex flex-wrap items-center gap-2 pb-3">
            <SearchInput value={search} onChange={onSearchChange} placeholder="Buscar por número" />
            <FilterCombobox
                label="Filtrar por tenant"
                value={tenantId}
                onValueChange={onTenantChange}
                items={{ all: "Todos os tenants", ...tenantLabels }}
                searchPlaceholder="Buscar tenant..."
                className="w-56"
            />
            <FilterSelect
                label="Filtrar por estoque"
                value={stock}
                onValueChange={onStockChange}
                items={didStockFilterLabels}
            />
        </div>
    )
}

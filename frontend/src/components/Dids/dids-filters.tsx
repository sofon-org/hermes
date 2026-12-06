// Barra de filtros da listagem de DIDs: busca por número, tenant e estoque.
import { useTranslation } from "react-i18next"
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
    const { t } = useTranslation("dids")
    return (
        <div className="flex flex-wrap items-center gap-2 pb-3">
            <SearchInput value={search} onChange={onSearchChange} placeholder={t("filters.searchNumber")} />
            <FilterCombobox
                label={t("filters.byTenant")}
                value={tenantId}
                onValueChange={onTenantChange}
                items={{ all: t("filters.allTenants"), ...tenantLabels }}
                searchPlaceholder={t("filters.searchTenant")}
                className="w-56"
            />
            <FilterSelect
                label={t("filters.byStock")}
                value={stock}
                onValueChange={onStockChange}
                items={didStockFilterLabels()}
            />
        </div>
    )
}

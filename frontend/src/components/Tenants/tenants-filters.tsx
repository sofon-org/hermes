// Barra de filtros da listagem de tenants: busca por nome ou domínio e status.
import { useTranslation } from "react-i18next"
import { FilterSelect } from "@/components/shared/pickers/filter-select"
import { SearchInput } from "@/components/shared/pickers/search-input"
import { tenantStatusFilterLabels } from "@/hooks/use-tenants"
import type { TenantsFiltersProps } from "./types"

export function TenantsFilters({ search, onSearchChange, status, onStatusChange }: TenantsFiltersProps) {
    const { t } = useTranslation("tenants")
    return (
        <div className="flex flex-wrap items-center gap-2 pb-3">
            <SearchInput value={search} onChange={onSearchChange} placeholder={t("filters.searchPlaceholder")} />
            <FilterSelect
                label={t("filters.statusLabel")}
                value={status}
                onValueChange={onStatusChange}
                items={tenantStatusFilterLabels()}
            />
        </div>
    )
}

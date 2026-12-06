// Barra de filtros da listagem de troncos: busca por nome e status.
import { useTranslation } from "react-i18next"
import { FilterSelect } from "@/components/shared/pickers/filter-select"
import { SearchInput } from "@/components/shared/pickers/search-input"
import { trunkStatusFilterLabels } from "@/hooks/use-trunks"
import type { TrunksFiltersProps } from "./types"

export function TrunksFilters({ search, onSearchChange, status, onStatusChange }: TrunksFiltersProps) {
    const { t } = useTranslation("trunks")
    return (
        <div className="flex flex-wrap items-center gap-2 pb-3">
            <SearchInput value={search} onChange={onSearchChange} placeholder={t("filters.searchPlaceholder")} />
            <FilterSelect
                label={t("filters.statusLabel")}
                value={status}
                onValueChange={onStatusChange}
                items={trunkStatusFilterLabels()}
            />
        </div>
    )
}

// Barra de filtros dos CDRs: período, tenant, tronco, direção, resultado e busca por número.
import { FilterXIcon } from "lucide-react"
import { useTranslation } from "react-i18next"
import { DateRangePicker } from "@/components/shared/pickers/date-picker"
import { FilterCombobox } from "@/components/shared/pickers/filter-combobox"
import { FilterSelect } from "@/components/shared/pickers/filter-select"
import { SearchInput } from "@/components/shared/pickers/search-input"
import { Button } from "@/components/ui/button"
import { cdrDirectionFilterLabels, cdrResultFilterLabels } from "@/hooks/use-cdrs"
import type { CdrsFiltersProps } from "./types"

export function CdrsFilters({
    range,
    onRangeChange,
    rangeError,
    canClear,
    onClear,
    tenants,
    tenantId,
    onTenantChange,
    trunks,
    trunkId,
    onTrunkChange,
    direction,
    onDirectionChange,
    result,
    onResultChange,
    number,
    onNumberChange,
}: CdrsFiltersProps) {
    const { t } = useTranslation("cdrs")
    const tenantItems = { all: t("filters.allTenants"), ...Object.fromEntries(tenants.map((t) => [t.id, t.name])) }

    const trunkItems = { all: t("filters.allTrunks"), ...Object.fromEntries(trunks.map((t) => [t.id, t.name])) }

    return (
        <div className="space-y-2 pb-4">
            <div className="space-y-3">
                <SearchInput
                    value={number}
                    onChange={onNumberChange}
                    placeholder={t("filters.searchNumber")}
                    className="max-w-80"
                />
                <div className="flex flex-wrap items-center gap-2">
                    <div className="w-64">
                        <DateRangePicker
                            from={range.from}
                            to={range.to}
                            onChange={onRangeChange}
                            invalid={rangeError !== null}
                        />
                    </div>
                    <FilterCombobox
                        label={t("filters.byTenant")}
                        value={tenantId}
                        onValueChange={onTenantChange}
                        items={tenantItems}
                        searchPlaceholder={t("filters.searchTenant")}
                        className="w-48"
                    />
                    <FilterCombobox
                        label={t("filters.byTrunk")}
                        value={trunkId}
                        onValueChange={onTrunkChange}
                        items={trunkItems}
                        searchPlaceholder={t("filters.searchTrunk")}
                        className="w-48"
                    />
                    <FilterSelect
                        label={t("filters.byDirection")}
                        value={direction}
                        onValueChange={onDirectionChange}
                        items={cdrDirectionFilterLabels()}
                    />
                    <FilterSelect
                        label={t("filters.byResult")}
                        value={result}
                        onValueChange={onResultChange}
                        items={cdrResultFilterLabels()}
                        className="w-44"
                    />
                    {canClear ? (
                        <Button type="button" variant="ghost" size="sm" onClick={onClear}>
                            <FilterXIcon />
                            {t("filters.clear")}
                        </Button>
                    ) : null}
                </div>
            </div>
            {rangeError ? <p className="text-destructive text-xs">{rangeError}</p> : null}
        </div>
    )
}

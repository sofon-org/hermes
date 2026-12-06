// Barra de filtros das contas SIP do tenant: busca por usuário e status.
import { useTranslation } from "react-i18next"
import { FilterSelect } from "@/components/shared/pickers/filter-select"
import { SearchInput } from "@/components/shared/pickers/search-input"
import { sipStatusFilterLabels } from "@/hooks/use-sip-accounts"
import type { SipAccountsFiltersProps } from "./types"

export function SipAccountsFilters({ search, onSearchChange, status, onStatusChange }: SipAccountsFiltersProps) {
    const { t } = useTranslation("sipAccounts")
    return (
        <div className="flex flex-wrap items-center gap-2 pb-3">
            <SearchInput value={search} onChange={onSearchChange} placeholder={t("filters.searchUser")} />
            <FilterSelect
                label={t("filters.byStatus")}
                value={status}
                onValueChange={onStatusChange}
                items={sipStatusFilterLabels()}
            />
        </div>
    )
}

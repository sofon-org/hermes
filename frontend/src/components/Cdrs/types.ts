// Props dos componentes da tela de CDR.
import type { Cdr, CdrDirectionFilter, CdrResultFilter } from "@/hooks/use-cdrs"

export type CdrDetailSheetProps = {
    cdr: Cdr | null
    onClose: () => void
    tenantNames: Map<string, string>
    tenantZones: Map<string, string>
    trunkNames: Map<string, string>
}

export type CdrsTableProps = {
    cdrs: Cdr[]
    onSelect: (cdr: Cdr) => void
    loading: boolean
    hasFilters: boolean
    tenantNames: Map<string, string>
    tenantZones: Map<string, string>
    trunkNames: Map<string, string>
}

export type CdrsFiltersProps = {
    range: { from: string; to: string }
    onRangeChange: (range: { from: string; to: string }) => void
    rangeError: string | null
    canClear: boolean
    onClear: () => void
    tenants: { id: string; name: string }[]
    tenantId: string
    onTenantChange: (value: string) => void
    trunks: { id: string; name: string }[]
    trunkId: string
    onTrunkChange: (value: string) => void
    direction: CdrDirectionFilter
    onDirectionChange: (value: CdrDirectionFilter) => void
    result: CdrResultFilter
    onResultChange: (value: CdrResultFilter) => void
    number: string
    onNumberChange: (value: string) => void
}

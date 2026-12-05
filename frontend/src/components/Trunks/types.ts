// Props dos componentes da tela de troncos.
import type { Trunk, TrunkForm, TrunkStatusFilter } from "@/hooks/use-trunks"

export type TrunksTableProps = {
    trunks: Trunk[]
    loading: boolean
    hasFilters: boolean
    onEdit: (trunk: Trunk) => void
    onDelete: (trunk: Trunk) => void
    onToggleStatus: (trunk: Trunk) => void
}

export type TrunksFiltersProps = {
    search: string
    onSearchChange: (value: string) => void
    status: TrunkStatusFilter
    onStatusChange: (value: TrunkStatusFilter) => void
}

type TrunkFormDialogBase = { open: boolean; onOpenChange: (open: boolean) => void }

export type TrunkFormDialogProps =
    | (TrunkFormDialogBase & { trunk: null; onCreate: (form: TrunkForm) => Promise<boolean>; onUpdate?: never })
    | (TrunkFormDialogBase & { trunk: Trunk; onCreate?: never; onUpdate: (form: TrunkForm) => Promise<boolean> })

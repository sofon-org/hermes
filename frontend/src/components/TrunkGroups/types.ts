// Props dos componentes da tela de grupos de tronco.

import type { TrunkGroup, TrunkGroupForm } from "@/hooks/use-trunk-groups"
import type { Trunk } from "@/hooks/use-trunks"

export type TrunkGroupsTableProps = {
    groups: TrunkGroup[]
    loading: boolean
    hasFilters: boolean
    onEdit: (group: TrunkGroup) => void
    onDelete: (group: TrunkGroup) => void
}

type TrunkGroupFormDialogBase = { open: boolean; onOpenChange: (open: boolean) => void }

export type TrunkGroupFormDialogProps =
    | (TrunkGroupFormDialogBase & {
          group: null
          onCreate: (form: TrunkGroupForm) => Promise<boolean>
          onUpdate?: never
      })
    | (TrunkGroupFormDialogBase & {
          group: TrunkGroup
          onCreate?: never
          onUpdate: (form: TrunkGroupForm) => Promise<boolean>
      })

export type TrunkOrderPickerProps = {
    value: string[]
    onChange: (value: string[]) => void
    trunks: Trunk[]
    loading: boolean
    invalid?: boolean
}

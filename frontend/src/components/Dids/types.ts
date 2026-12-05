// Props dos componentes da tela de DIDs.
import type { Did, DidForm, DidStockFilter } from "@/hooks/use-dids"

export type DidsTableProps = {
    dids: Did[]
    loading: boolean
    hasFilters: boolean
    tenantLabels: Record<string, string>
    // nomes das contas SIP, só disponíveis quando a lista está filtrada por um tenant
    accountLabels: Record<string, string>
    onEdit: (did: Did) => void
    // atribuir (só em estoque) e devolver ao estoque (só atribuído)
    onAssign: (did: Did) => void
    onRelease: (did: Did) => void
    onDelete: (did: Did) => void
}

export type DidsFiltersProps = {
    search: string
    onSearchChange: (value: string) => void
    tenantId: string
    onTenantChange: (value: string) => void
    tenantLabels: Record<string, string>
    stock: DidStockFilter
    onStockChange: (value: DidStockFilter) => void
}

type DidFormDialogBase = { open: boolean; onOpenChange: (open: boolean) => void; tenantLabels: Record<string, string> }

export type DidFormDialogProps =
    | (DidFormDialogBase & {
          did: null
          defaultTenantId: string
          onCreate: (form: DidForm) => Promise<boolean>
          onUpdate?: never
      })
    | (DidFormDialogBase & {
          did: Did
          defaultTenantId?: never
          onCreate?: never
          onUpdate: (form: DidForm) => Promise<boolean>
      })

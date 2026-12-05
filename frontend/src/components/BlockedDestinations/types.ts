// Props dos componentes da tela de destinos bloqueados.
import type { BlockedDestination, BlockedDestinationForm } from "@/hooks/use-blocked-destinations"

export type BlockedDestinationsTableProps = {
    destinations: BlockedDestination[]
    loading: boolean
    hasFilters: boolean
    onDelete: (destination: BlockedDestination) => void
}

export type BlockedDestinationFormDialogProps = {
    open: boolean
    onOpenChange: (open: boolean) => void
    onCreate: (form: BlockedDestinationForm) => Promise<boolean>
}

// Props dos componentes da tela de tarifas do tronco.
import type { ImportMode, ImportResult, ImportRow, TrunkRate, TrunkRateForm } from "@/hooks/use-trunk-rates"

export type TrunkRatesTableProps = {
    rates: TrunkRate[]
    loading: boolean
    hasFilters: boolean
    onEdit: (rate: TrunkRate) => void
    onDelete: (rate: TrunkRate) => void
}

type TrunkRateFormDialogBase = { open: boolean; onOpenChange: (open: boolean) => void }

export type TrunkRateFormDialogProps =
    | (TrunkRateFormDialogBase & { rate: null; onCreate: (form: TrunkRateForm) => Promise<boolean>; onUpdate?: never })
    | (TrunkRateFormDialogBase & {
          rate: TrunkRate
          onCreate?: never
          onUpdate: (form: TrunkRateForm) => Promise<boolean>
      })

export type TrunkRatesImportDialogProps = {
    open: boolean
    onOpenChange: (open: boolean) => void
    onImport: (rows: ImportRow[], mode: ImportMode) => Promise<ImportResult | null>
}

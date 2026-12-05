// Props dos componentes das contas SIP do tenant.
import type { SipAccount, SipAccountForm, SipStatusFilter } from "@/hooks/use-sip-accounts"

export type SipAccountsTableProps = {
    accounts: SipAccount[]
    loading: boolean
    hasFilters: boolean
    onEdit: (account: SipAccount) => void
    onDelete: (account: SipAccount) => void
    onToggleStatus: (account: SipAccount) => void
    onResetPassword: (account: SipAccount) => void
}

export type SipAccountsFiltersProps = {
    search: string
    onSearchChange: (value: string) => void
    status: SipStatusFilter
    onStatusChange: (value: SipStatusFilter) => void
}

type SipAccountFormDialogBase = { open: boolean; onOpenChange: (open: boolean) => void; tenantId: string }

export type SipAccountFormDialogProps =
    | (SipAccountFormDialogBase & {
          account: null
          onCreate: (form: SipAccountForm) => Promise<boolean>
          onUpdate?: never
      })
    | (SipAccountFormDialogBase & {
          account: SipAccount
          onCreate?: never
          onUpdate: (form: SipAccountForm) => Promise<boolean>
      })

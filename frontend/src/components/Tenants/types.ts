// Props dos componentes da tela de tenants.
import type { Tenant, TenantForm, TenantStatusFilter } from "@/hooks/use-tenants"

export type TenantsTableProps = {
    tenants: Tenant[]
    loading: boolean
    hasFilters: boolean
    routePlanLabels: Record<string, string>
    onEdit: (tenant: Tenant) => void
    onDelete: (tenant: Tenant) => void
    onToggleStatus: (tenant: Tenant) => void
    onReleaseUsage: (tenant: Tenant) => void
}

export type TenantsFiltersProps = {
    search: string
    onSearchChange: (value: string) => void
    status: TenantStatusFilter
    onStatusChange: (value: TenantStatusFilter) => void
}

type TenantFormDialogBase = { open: boolean; onOpenChange: (open: boolean) => void }

export type TenantFormDialogProps =
    | (TenantFormDialogBase & { tenant: null; onCreate: (form: TenantForm) => Promise<boolean>; onUpdate?: never })
    | (TenantFormDialogBase & { tenant: Tenant; onCreate?: never; onUpdate: (form: TenantForm) => Promise<boolean> })

export type DeleteTenantDialogProps = {
    tenant: Tenant | null
    onOpenChange: (open: boolean) => void
    onDelete: (id: string) => Promise<boolean>
}

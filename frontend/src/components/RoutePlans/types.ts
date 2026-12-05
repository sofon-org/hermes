// Props dos componentes das telas de planos de rota e de rotas.
import type { OutboundRoute, OutboundRouteForm } from "@/hooks/use-outbound-routes"
import type { RoutePlan, RoutePlanForm } from "@/hooks/use-route-plans"

export type RoutePlansTableProps = {
    plans: RoutePlan[]
    loading: boolean
    hasFilters: boolean
    onEdit: (plan: RoutePlan) => void
    onDelete: (plan: RoutePlan) => void
}

type DialogBase = { open: boolean; onOpenChange: (open: boolean) => void }

export type RoutePlanFormDialogProps =
    | (DialogBase & { plan: null; onCreate: (form: RoutePlanForm) => Promise<boolean>; onUpdate?: never })
    | (DialogBase & { plan: RoutePlan; onCreate?: never; onUpdate: (form: RoutePlanForm) => Promise<boolean> })

export type OutboundRoutesTableProps = {
    routes: OutboundRoute[]
    groupNames: Record<string, string>
    loading: boolean
    onEdit: (route: OutboundRoute) => void
    onDelete: (route: OutboundRoute) => void
}

export type OutboundRouteFormDialogProps =
    | (DialogBase & { route: null; onCreate: (form: OutboundRouteForm) => Promise<boolean>; onUpdate?: never })
    | (DialogBase & {
          route: OutboundRoute
          onCreate?: never
          onUpdate: (form: OutboundRouteForm) => Promise<boolean>
      })

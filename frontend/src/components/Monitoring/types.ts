import type { ReactNode } from "react"
// Props dos componentes da tela de Monitoramento.
import type { MonitorEvent, MonitoringOverview, TenantGroup, TrunkStatus } from "@/hooks/use-monitoring"

export type MonitoringSummaryProps = { overview: MonitoringOverview | null; loading: boolean }
export type TrunkStatusGridProps = { trunks: TrunkStatus[]; loading: boolean }
export type ExtensionGroupsProps = { groups: TenantGroup[]; loading: boolean; hasFilters: boolean }
export type ExtensionGroupProps = { group: TenantGroup }
export type UptimeStripProps = { blocks: TrunkStatus["uptime"]["blocks"]; now?: number }
export type EventsListProps = { events: MonitorEvent[]; loading: boolean }
export type AnimatedTabTriggerProps = { value: string; active: boolean; children: ReactNode }
export type AnimatedTabPanelProps = { children: ReactNode }

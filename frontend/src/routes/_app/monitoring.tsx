// Tela de Monitoramento em duas abas: Telefonia (troncos, ramais e histórico de quedas) e Infraestrutura (serviços, fila de
// CDR, tráfego SIP e IPs bloqueados). Cada aba só consulta a API enquanto está aberta.
import { createFileRoute } from "@tanstack/react-router"
import { AnimatedTabPanel, AnimatedTabTrigger } from "@/components/Monitoring/animated-tab"
import { EventsList } from "@/components/Monitoring/events-list"
import { ExtensionGroups } from "@/components/Monitoring/extension-groups"
import { InfraPanel } from "@/components/Monitoring/infra-panel"
import { LiveIndicator } from "@/components/Monitoring/live-indicator"
import { MonitoringSummary } from "@/components/Monitoring/monitoring-summary"
import { TrunkStatusGrid } from "@/components/Monitoring/trunk-status-grid"
import { AnimatedTabs } from "@/components/shared/layout/animated-tabs"
import { PageHeader } from "@/components/shared/layout/page-header"
import { PaginationBar } from "@/components/shared/layout/pagination-bar"
import { FilterSelect } from "@/components/shared/pickers/filter-select"
import { SearchInput } from "@/components/shared/pickers/search-input"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList } from "@/components/ui/tabs"
import {
    eventTypeFilterLabels,
    useMonitorEvents,
    useMonitoredTenants,
    useMonitoringOverview,
} from "@/hooks/use-monitoring"

// A aba fica na URL (?tab=infra&list=events) para o F5 e o link compartilhado voltarem para ela. Valor desconhecido cai no padrão.
const MAIN_TABS = ["telephony", "infra"] as const
const LIST_TABS = ["extensions", "events"] as const
type MainTab = (typeof MAIN_TABS)[number]
type ListTab = (typeof LIST_TABS)[number]
const pick = <T extends string>(options: readonly T[], value: unknown): T | undefined =>
    options.find((option) => option === value)

export const Route = createFileRoute("/_app/monitoring")({
    validateSearch: (search: Record<string, unknown>): { tab?: MainTab; list?: ListTab } => ({
        ...(pick(MAIN_TABS, search.tab) && pick(MAIN_TABS, search.tab) !== "telephony"
            ? { tab: pick(MAIN_TABS, search.tab) }
            : {}),
        ...(pick(LIST_TABS, search.list) && pick(LIST_TABS, search.list) !== "extensions"
            ? { list: pick(LIST_TABS, search.list) }
            : {}),
    }),
    component: MonitoringPage,
})

const mainTabs = [
    { value: "telephony", label: "Telefonia" },
    { value: "infra", label: "Infraestrutura" },
] as const

function MonitoringPage() {
    const { tab: main = "telephony" } = Route.useSearch()
    const navigate = Route.useNavigate()
    // a aba padrão sai da URL; trocar de aba não empilha histórico
    const setMain = (value: string) =>
        navigate({
            search: (prev) => ({ ...prev, tab: value === "telephony" ? undefined : (value as MainTab) }),
            replace: true,
        })
    return (
        <div className="space-y-6">
            <PageHeader
                className="pb-0"
                title="Monitoramento"
                description="Telefonia: troncos e ramais. Infraestrutura: serviços, fila de CDR, tráfego SIP e bloqueios de rede."
            />
            <AnimatedTabs value={main} onValueChange={setMain} items={mainTabs}>
                {main === "telephony" ? <TelephonyPanel /> : <InfraPanel />}
            </AnimatedTabs>
        </div>
    )
}

function TelephonyPanel() {
    const { overview, loading } = useMonitoringOverview()
    const tenants = useMonitoredTenants()
    const events = useMonitorEvents()
    const { list: tab = "extensions" } = Route.useSearch()
    const navigate = Route.useNavigate()
    const setTab = (value: string) =>
        navigate({
            search: (prev) => ({ ...prev, list: value === "extensions" ? undefined : (value as ListTab) }),
            replace: true,
        })

    return (
        <div className="space-y-6">
            <div className="flex justify-end">
                <LiveIndicator lastCheckAt={overview?.lastCheckAt ?? null} />
            </div>
            <MonitoringSummary overview={overview} loading={loading} />
            <section className="space-y-3">
                <h2 className="text-[13px] font-medium">Troncos</h2>
                <TrunkStatusGrid trunks={overview?.trunks ?? []} loading={loading} />
            </section>
            <Tabs value={tab} onValueChange={(value) => setTab(value as string)}>
                <TabsList variant="line" className="border-b">
                    <AnimatedTabTrigger value="extensions" active={tab === "extensions"}>
                        Ramais
                        {overview ? (
                            <span className="text-muted-foreground tabular-nums">{overview.extensions.total}</span>
                        ) : null}
                    </AnimatedTabTrigger>
                    <AnimatedTabTrigger value="events" active={tab === "events"}>
                        Histórico
                    </AnimatedTabTrigger>
                </TabsList>
                <TabsContent value="extensions" className="pt-4">
                    <AnimatedTabPanel>
                        <div className="flex flex-wrap items-center gap-2">
                            <SearchInput
                                value={tenants.search}
                                onChange={tenants.setSearch}
                                placeholder="Buscar empresa"
                                className="max-w-72"
                            />
                            <Button
                                variant={tenants.problems ? "secondary" : "outline"}
                                aria-pressed={tenants.problems}
                                onClick={() => tenants.setProblems(!tenants.problems)}
                            >
                                Só com problema
                            </Button>
                        </div>
                        <ExtensionGroups
                            groups={tenants.groups}
                            loading={tenants.loading}
                            hasFilters={tenants.hasFilters}
                        />
                        {tenants.total > 0 ? (
                            <PaginationBar
                                total={tenants.total}
                                limit={tenants.limit}
                                page={tenants.page}
                                onPageChange={tenants.setPage}
                            />
                        ) : null}
                    </AnimatedTabPanel>
                </TabsContent>
                <TabsContent value="events" className="pt-4">
                    <AnimatedTabPanel>
                        <FilterSelect
                            label="Filtrar por tipo"
                            value={events.entityType}
                            onValueChange={events.setEntityType}
                            items={eventTypeFilterLabels}
                        />
                        <EventsList events={events.events} loading={events.loading} />
                        {events.total > 0 ? (
                            <PaginationBar
                                total={events.total}
                                limit={events.limit}
                                page={events.page}
                                onPageChange={events.setPage}
                            />
                        ) : null}
                    </AnimatedTabPanel>
                </TabsContent>
            </Tabs>
        </div>
    )
}

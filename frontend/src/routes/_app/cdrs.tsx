// Tela de CDR: chamadas de um período com filtros, paginação e exportação CSV. Filtros e página ficam na URL.

import { createFileRoute } from "@tanstack/react-router"
import { useState } from "react"
import { useTranslation } from "react-i18next"
import { CdrDetailSheet } from "@/components/Cdrs/cdr-detail-sheet"
import { CdrExportMenu } from "@/components/Cdrs/cdr-export-menu"
import { CdrsFilters } from "@/components/Cdrs/cdrs-filters"
import { CdrsTable } from "@/components/Cdrs/cdrs-table"
import { CallsChartCard } from "@/components/shared/charts/calls-chart"
import { PageHeader } from "@/components/shared/layout/page-header"
import { PaginationBar } from "@/components/shared/layout/pagination-bar"
import { useCdrTimeseries } from "@/hooks/use-cdr-timeseries"
import { type Cdr, parseCdrSearch, useCdrLookups, useCdrs } from "@/hooks/use-cdrs"
import { DEFAULT_TIME_ZONE } from "@/lib/time-zone"
import { cn } from "@/lib/utils"

export const Route = createFileRoute("/_app/cdrs")({
    validateSearch: parseCdrSearch,
    component: CdrsPage,
})

function CdrsPage() {
    const { t } = useTranslation("cdrs")
    const search = Route.useSearch()
    const navigate = Route.useNavigate()
    // filtros na URL (F5 e link voltam para a mesma busca); trocar filtro não empilha histórico
    const lookups = useCdrLookups()
    // o período digitado vale no relógio da empresa filtrada; sem filtro de empresa, no do provedor (São Paulo)
    const timeZone = (search.tenant && lookups.tenantZones.get(search.tenant)) || DEFAULT_TIME_ZONE
    const cdrs = useCdrs(
        search,
        (patch) => navigate({ search: (prev) => ({ ...prev, ...patch }), replace: true, resetScroll: false }),
        timeZone,
    )
    const timeseries = useCdrTimeseries(cdrs.filterParams)
    const [selected, setSelected] = useState<Cdr | null>(null)

    return (
        <>
            <PageHeader
                title={t("page.title")}
                description={t("page.description")}
                actions={
                    <CdrExportMenu
                        disabled={cdrs.rangeError !== null}
                        exporting={cdrs.exporting}
                        onExport={cdrs.exportFile}
                    />
                }
            />
            <CdrsFilters
                range={cdrs.range}
                onRangeChange={cdrs.setRange}
                rangeError={cdrs.rangeError}
                canClear={cdrs.canClear}
                onClear={cdrs.clearFilters}
                tenants={lookups.tenants}
                tenantId={cdrs.tenantId}
                onTenantChange={cdrs.setTenantId}
                trunks={lookups.trunks}
                trunkId={cdrs.trunkId}
                onTrunkChange={cdrs.setTrunkId}
                direction={cdrs.direction}
                onDirectionChange={cdrs.setDirection}
                result={cdrs.result}
                onResultChange={cdrs.setResult}
                number={cdrs.number}
                onNumberChange={cdrs.setNumber}
            />
            {cdrs.rangeError ? null : (
                <>
                    {!cdrs.loading && cdrs.cdrs.length === 0 ? null : (
                        <div className="mb-4">
                            <CallsChartCard series={timeseries.series} loading={timeseries.loading} />
                        </div>
                    )}
                    <div className={cn("transition-opacity", cdrs.fetching && "opacity-60")}>
                        <CdrsTable
                            cdrs={cdrs.cdrs}
                            loading={cdrs.loading}
                            hasFilters={cdrs.hasFilters}
                            onSelect={setSelected}
                            tenantNames={lookups.tenantNames}
                            tenantZones={lookups.tenantZones}
                            trunkNames={lookups.trunkNames}
                        />
                    </div>
                    {cdrs.total > 0 ? (
                        <PaginationBar
                            fetching={cdrs.fetching}
                            total={cdrs.total}
                            totalCapped={cdrs.totalCapped}
                            limit={cdrs.limit}
                            page={cdrs.page}
                            onPageChange={cdrs.setPage}
                        />
                    ) : null}
                </>
            )}
            <CdrDetailSheet
                cdr={selected}
                onClose={() => setSelected(null)}
                tenantNames={lookups.tenantNames}
                tenantZones={lookups.tenantZones}
                trunkNames={lookups.trunkNames}
            />
        </>
    )
}

// Portal: chamadas dos itens que o usuário pode ver, com período, direção, resultado e busca por número.

import { createFileRoute } from "@tanstack/react-router"
import { FilterXIcon } from "lucide-react"
import { useTranslation } from "react-i18next"
import { CdrExportMenu } from "@/components/Cdrs/cdr-export-menu"
import { PortalCdrsTable } from "@/components/Portal/portal-tables"
import { PageHeader } from "@/components/shared/layout/page-header"
import { PaginationBar } from "@/components/shared/layout/pagination-bar"
import { DateRangePicker } from "@/components/shared/pickers/date-picker"
import { FilterSelect } from "@/components/shared/pickers/filter-select"
import { SearchInput } from "@/components/shared/pickers/search-input"
import { Button } from "@/components/ui/button"
import { useAuth } from "@/hooks/use-auth"
import { cdrDirectionFilterLabels, cdrResultFilterLabels, parseCdrSearch, useCdrs } from "@/hooks/use-cdrs"
import { cn } from "@/lib/utils"

// Filtros e página na URL, como no CDR da equipe (F5 e link voltam para a mesma busca).
export const Route = createFileRoute("/_app/portal/cdrs")({ validateSearch: parseCdrSearch, component: PortalCdrsPage })

function PortalCdrsPage() {
    const { t } = useTranslation("cdrs")
    const search = Route.useSearch()
    const navigate = Route.useNavigate()
    const { timeZone } = useAuth()
    const cdrs = useCdrs(
        search,
        (patch) => navigate({ search: (prev) => ({ ...prev, ...patch }), replace: true, resetScroll: false }),
        timeZone,
    )

    return (
        <>
            <PageHeader
                title={t("page.portalTitle")}
                description={t("page.portalDescription")}
                actions={
                    <CdrExportMenu
                        disabled={cdrs.rangeError !== null}
                        exporting={cdrs.exporting}
                        onExport={cdrs.exportFile}
                    />
                }
            />
            <div className="space-y-3 pb-4">
                <SearchInput
                    value={cdrs.number}
                    onChange={cdrs.setNumber}
                    placeholder={t("filters.searchNumber")}
                    className="max-w-80"
                />
                <div className="flex flex-wrap items-center gap-2">
                    <div className="w-64">
                        <DateRangePicker
                            from={cdrs.range.from}
                            to={cdrs.range.to}
                            onChange={cdrs.setRange}
                            invalid={cdrs.rangeError !== null}
                        />
                    </div>
                    <FilterSelect
                        label={t("filters.byDirection")}
                        value={cdrs.direction}
                        onValueChange={cdrs.setDirection}
                        items={cdrDirectionFilterLabels()}
                    />
                    <FilterSelect
                        label={t("filters.byResult")}
                        value={cdrs.result}
                        onValueChange={cdrs.setResult}
                        items={cdrResultFilterLabels()}
                        className="w-44"
                    />
                    {cdrs.canClear ? (
                        <Button type="button" variant="ghost" size="sm" onClick={cdrs.clearFilters}>
                            <FilterXIcon />
                            {t("filters.clear")}
                        </Button>
                    ) : null}
                </div>
                {cdrs.rangeError ? <p className="text-destructive text-xs">{cdrs.rangeError}</p> : null}
            </div>
            {cdrs.rangeError ? null : (
                <>
                    <div className={cn("transition-opacity", cdrs.fetching && "opacity-60")}>
                        <PortalCdrsTable
                            cdrs={cdrs.cdrs}
                            loading={cdrs.loading}
                            hasFilters={cdrs.hasFilters}
                            timeZone={timeZone}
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
        </>
    )
}

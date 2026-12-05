// Portal: DIDs que o usuário pode ver (o admin vê todos os do tenant). Só leitura.
import { createFileRoute } from "@tanstack/react-router"
import { PortalDidsTable } from "@/components/Portal/portal-tables"
import { PageHeader } from "@/components/shared/layout/page-header"
import { PaginationBar } from "@/components/shared/layout/pagination-bar"
import { SearchInput } from "@/components/shared/pickers/search-input"
import { useDids } from "@/hooks/use-dids"

export const Route = createFileRoute("/_app/portal/dids")({ component: PortalDidsPage })

function PortalDidsPage() {
    const dids = useDids()

    return (
        <>
            <PageHeader title="DIDs" description="Números de entrada da sua empresa." />
            <div className="pb-3">
                <SearchInput value={dids.search} onChange={dids.setSearch} placeholder="Buscar por número" />
            </div>
            <PortalDidsTable dids={dids.dids} loading={dids.loading} hasFilters={dids.hasFilters} />
            {dids.total > 0 ? (
                <PaginationBar total={dids.total} limit={dids.limit} page={dids.page} onPageChange={dids.setPage} />
            ) : null}
        </>
    )
}

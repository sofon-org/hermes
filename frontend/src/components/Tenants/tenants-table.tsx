// Tabela de tenants (presentacional): nome com link para o detalhe, domínio SIP, canais, plano, status e menu de ações.
import { Link } from "@tanstack/react-router"
import { Building2Icon, LockIcon, LockOpenIcon, UserRoundIcon, UsersIcon } from "lucide-react"
import { statusTones, ToneBadge } from "@/components/shared/badges/tone-badge"
import { TableEmpty } from "@/components/shared/feedback/table-empty"
import { TableSkeletonRows } from "@/components/shared/feedback/table-skeleton-rows"
import { RowActions } from "@/components/shared/layout/row-actions"
import { DropdownMenuItem } from "@/components/ui/dropdown-menu"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { blockSourceLabels, tenantStatusLabels } from "@/hooks/use-tenants"
import type { TenantsTableProps } from "./types"

export function TenantsTable({
    tenants,
    loading,
    hasFilters,
    routePlanLabels,
    onEdit,
    onDelete,
    onToggleStatus,
}: TenantsTableProps) {
    if (!loading && tenants.length === 0) {
        return (
            <TableEmpty
                icon={Building2Icon}
                title="Nenhum tenant encontrado"
                hasFilters={hasFilters}
                emptyHint="Cadastre o primeiro tenant."
            />
        )
    }

    return (
        <Table>
            <TableHeader>
                <TableRow>
                    <TableHead>Nome</TableHead>
                    <TableHead>Domínio SIP</TableHead>
                    <TableHead>Canais (entrada / saída)</TableHead>
                    <TableHead>Plano de rotas</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="w-10" />
                </TableRow>
            </TableHeader>
            <TableBody>
                {loading ? (
                    <TableSkeletonRows columns={6} rows={5} />
                ) : (
                    tenants.map((tenant) => (
                        <TableRow key={tenant.id}>
                            <TableCell className="font-medium">
                                <Link
                                    to="/tenants/$tenantId"
                                    params={{ tenantId: tenant.id }}
                                    className="hover:underline"
                                >
                                    {tenant.name}
                                </Link>
                            </TableCell>
                            <TableCell className="font-mono text-xs">{tenant.sipDomain}</TableCell>
                            <TableCell>
                                {tenant.maxInbound} / {tenant.maxOutbound}
                            </TableCell>
                            <TableCell className="text-muted-foreground">
                                {routePlanLabels[tenant.routePlanId] ?? "-"}
                            </TableCell>
                            <TableCell>
                                <ToneBadge tone={statusTones[tenant.status]}>
                                    {tenantStatusLabels[tenant.status]}
                                    {tenant.blockedBy ? ` ${blockSourceLabels[tenant.blockedBy]}` : ""}
                                </ToneBadge>
                            </TableCell>
                            <TableCell>
                                <RowActions
                                    label={tenant.name}
                                    onEdit={() => onEdit(tenant)}
                                    onDelete={() => onDelete(tenant)}
                                >
                                    <DropdownMenuItem
                                        render={<Link to="/sip-accounts" search={{ tenant: tenant.id }} />}
                                    >
                                        <UserRoundIcon />
                                        Contas SIP
                                    </DropdownMenuItem>
                                    <DropdownMenuItem render={<Link to="/users" search={{ tenant: tenant.id }} />}>
                                        <UsersIcon />
                                        Usuários
                                    </DropdownMenuItem>
                                    <DropdownMenuItem onClick={() => onToggleStatus(tenant)}>
                                        {tenant.status === "active" ? <LockIcon /> : <LockOpenIcon />}
                                        {tenant.status === "active" ? "Bloquear" : "Desbloquear"}
                                    </DropdownMenuItem>
                                </RowActions>
                            </TableCell>
                        </TableRow>
                    ))
                )}
            </TableBody>
        </Table>
    )
}

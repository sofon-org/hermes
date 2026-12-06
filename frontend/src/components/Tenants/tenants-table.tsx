// Tabela de tenants (presentacional): nome com link para o detalhe, domínio SIP, canais, plano, status e menu de ações.
import { Link } from "@tanstack/react-router"
import { Building2Icon, GaugeIcon, LockIcon, LockOpenIcon, UserRoundIcon, UsersIcon } from "lucide-react"
import { useTranslation } from "react-i18next"
import { statusTones, ToneBadge } from "@/components/shared/badges/tone-badge"
import { TableEmpty } from "@/components/shared/feedback/table-empty"
import { TableSkeletonRows } from "@/components/shared/feedback/table-skeleton-rows"
import { RowActions } from "@/components/shared/layout/row-actions"
import { DropdownMenuItem } from "@/components/ui/dropdown-menu"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { blockSourceLabel, tenantStatusLabel } from "@/hooks/use-tenants"
import type { TenantsTableProps } from "./types"

export function TenantsTable({
    tenants,
    loading,
    hasFilters,
    routePlanLabels,
    onEdit,
    onDelete,
    onToggleStatus,
    onReleaseUsage,
}: TenantsTableProps) {
    const { t } = useTranslation("tenants")
    if (!loading && tenants.length === 0) {
        return (
            <TableEmpty
                icon={Building2Icon}
                title={t("table.emptyTitle")}
                hasFilters={hasFilters}
                emptyHint={t("table.emptyHint")}
            />
        )
    }

    return (
        <Table>
            <TableHeader>
                <TableRow>
                    <TableHead>{t("table.name")}</TableHead>
                    <TableHead>{t("table.sipDomain")}</TableHead>
                    <TableHead>{t("table.channels")}</TableHead>
                    <TableHead>{t("table.routePlan")}</TableHead>
                    <TableHead>{t("table.status")}</TableHead>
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
                                    {tenantStatusLabel(tenant.status)}
                                    {tenant.blockedBy ? ` ${blockSourceLabel(tenant.blockedBy)}` : ""}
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
                                        {t("table.sipAccounts")}
                                    </DropdownMenuItem>
                                    <DropdownMenuItem render={<Link to="/users" search={{ tenant: tenant.id }} />}>
                                        <UsersIcon />
                                        {t("table.users")}
                                    </DropdownMenuItem>
                                    <DropdownMenuItem onClick={() => onToggleStatus(tenant)}>
                                        {tenant.status === "active" ? <LockIcon /> : <LockOpenIcon />}
                                        {tenant.status === "active" ? t("table.block") : t("table.unblock")}
                                    </DropdownMenuItem>
                                    {tenant.maxDailyMinutes !== null ? (
                                        <DropdownMenuItem onClick={() => onReleaseUsage(tenant)}>
                                            <GaugeIcon />
                                            {t("table.releaseUsage")}
                                        </DropdownMenuItem>
                                    ) : null}
                                </RowActions>
                            </TableCell>
                        </TableRow>
                    ))
                )}
            </TableBody>
        </Table>
    )
}

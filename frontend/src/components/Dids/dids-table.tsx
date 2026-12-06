// Tabela de DIDs (presentacional): número, tenant (ou selo de estoque), destino e menu de ações.
import { PackageIcon, PhoneIncomingIcon, UserPlusIcon } from "lucide-react"
import { useTranslation } from "react-i18next"
import { ToneBadge } from "@/components/shared/badges/tone-badge"
import { TableEmpty } from "@/components/shared/feedback/table-empty"
import { TableSkeletonRows } from "@/components/shared/feedback/table-skeleton-rows"
import { RowActions } from "@/components/shared/layout/row-actions"
import { DropdownMenuItem } from "@/components/ui/dropdown-menu"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { type Did, didDestinationLabels } from "@/hooks/use-dids"
import type { DidsTableProps } from "./types"

const destinationText = (did: Did, accountLabels: Record<string, string>) => {
    if (!did.destinationType) return "-"
    if (did.destinationType === "sip_account")
        return accountLabels[did.destinationSipAccountId ?? ""] ?? didDestinationLabels.sip_account
    return did.destinationPort ? `${did.destinationAddress}:${did.destinationPort}` : (did.destinationAddress ?? "-")
}

export function DidsTable({
    dids,
    loading,
    hasFilters,
    tenantLabels,
    accountLabels,
    onEdit,
    onAssign,
    onRelease,
    onDelete,
}: DidsTableProps) {
    const { t } = useTranslation("dids")
    if (!loading && dids.length === 0) {
        return (
            <TableEmpty
                icon={PhoneIncomingIcon}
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
                    <TableHead>{t("table.number")}</TableHead>
                    <TableHead>{t("table.tenant")}</TableHead>
                    <TableHead>{t("table.destinationType")}</TableHead>
                    <TableHead>{t("table.destination")}</TableHead>
                    <TableHead className="w-10" />
                </TableRow>
            </TableHeader>
            <TableBody>
                {loading ? (
                    <TableSkeletonRows columns={5} rows={5} />
                ) : (
                    dids.map((did) => (
                        <TableRow key={did.id}>
                            <TableCell className="font-mono text-xs font-medium">{did.number}</TableCell>
                            <TableCell>
                                {did.tenantId ? (
                                    (tenantLabels[did.tenantId] ?? "-")
                                ) : (
                                    <ToneBadge tone="info">{t("table.inStock")}</ToneBadge>
                                )}
                            </TableCell>
                            <TableCell className="text-muted-foreground">
                                {did.destinationType ? didDestinationLabels[did.destinationType] : "-"}
                            </TableCell>
                            <TableCell className="font-mono text-xs">{destinationText(did, accountLabels)}</TableCell>
                            <TableCell>
                                <RowActions
                                    label={did.number}
                                    onEdit={did.tenantId ? () => onEdit(did) : undefined}
                                    onDelete={() => onDelete(did)}
                                >
                                    {did.tenantId ? (
                                        <DropdownMenuItem onClick={() => onRelease(did)}>
                                            <PackageIcon />
                                            {t("table.release")}
                                        </DropdownMenuItem>
                                    ) : (
                                        <DropdownMenuItem onClick={() => onAssign(did)}>
                                            <UserPlusIcon />
                                            {t("table.assign")}
                                        </DropdownMenuItem>
                                    )}
                                </RowActions>
                            </TableCell>
                        </TableRow>
                    ))
                )}
            </TableBody>
        </Table>
    )
}

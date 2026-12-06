// Tabela das contas SIP do tenant (presentacional): URI, autenticação, DDD, limites, status e menu de ações.
import { KeyRoundIcon, LockIcon, LockOpenIcon, UserRoundIcon } from "lucide-react"
import { useTranslation } from "react-i18next"
import { statusTones, ToneBadge } from "@/components/shared/badges/tone-badge"
import { TableEmpty } from "@/components/shared/feedback/table-empty"
import { TableSkeletonRows } from "@/components/shared/feedback/table-skeleton-rows"
import { RowActions } from "@/components/shared/layout/row-actions"
import { DropdownMenuItem } from "@/components/ui/dropdown-menu"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { sipAuthTypeLabels, sipStatusLabels } from "@/hooks/use-sip-accounts"
import type { SipAccountsTableProps } from "./types"

export function SipAccountsTable({
    accounts,
    loading,
    hasFilters,
    onEdit,
    onDelete,
    onToggleStatus,
    onResetPassword,
}: SipAccountsTableProps) {
    const { t } = useTranslation("sipAccounts")
    const limit = (value: number | null) => value ?? t("table.defaultLimit")
    if (!loading && accounts.length === 0) {
        return (
            <TableEmpty
                icon={UserRoundIcon}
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
                    <TableHead>{t("table.account")}</TableHead>
                    <TableHead>{t("table.authentication")}</TableHead>
                    <TableHead>{t("table.areaCode")}</TableHead>
                    <TableHead>{t("table.channels")}</TableHead>
                    <TableHead>{t("table.status")}</TableHead>
                    <TableHead className="w-10" />
                </TableRow>
            </TableHeader>
            <TableBody>
                {loading ? (
                    <TableSkeletonRows columns={6} rows={4} />
                ) : (
                    accounts.map((account) => (
                        <TableRow key={account.id}>
                            <TableCell className="font-mono text-xs">{account.sipUri}</TableCell>
                            <TableCell>
                                {sipAuthTypeLabels[account.authType]}
                                {account.authType === "ip" ? (
                                    <span className="text-muted-foreground ml-1 text-xs">
                                        ({account.addresses.length})
                                    </span>
                                ) : null}
                            </TableCell>
                            <TableCell>{account.areaCode}</TableCell>
                            <TableCell>
                                {limit(account.maxInbound)} / {limit(account.maxOutbound)}
                            </TableCell>
                            <TableCell>
                                <ToneBadge tone={statusTones[account.status]}>
                                    {sipStatusLabels[account.status]}
                                </ToneBadge>
                            </TableCell>
                            <TableCell>
                                <RowActions
                                    label={account.username}
                                    onEdit={() => onEdit(account)}
                                    onDelete={() => onDelete(account)}
                                >
                                    {account.authType === "digest" ? (
                                        <DropdownMenuItem onClick={() => onResetPassword(account)}>
                                            <KeyRoundIcon />
                                            {t("table.resetPassword")}
                                        </DropdownMenuItem>
                                    ) : null}
                                    <DropdownMenuItem onClick={() => onToggleStatus(account)}>
                                        {account.status === "active" ? <LockIcon /> : <LockOpenIcon />}
                                        {account.status === "active" ? t("table.block") : t("table.unblock")}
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

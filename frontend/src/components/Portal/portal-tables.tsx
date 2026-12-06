// Tabelas só de leitura do portal da empresa: contas SIP, DIDs e chamadas. Sem tronco, tarifa nem custo da operadora.
import { PhoneCallIcon, PhoneIncomingIcon, UserRoundIcon } from "lucide-react"
import { useTranslation } from "react-i18next"
import { statusTones, ToneBadge } from "@/components/shared/badges/tone-badge"
import { TableEmpty } from "@/components/shared/feedback/table-empty"
import { TableSkeletonRows } from "@/components/shared/feedback/table-skeleton-rows"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { type Cdr, cdrDirectionLabels, cdrReasonLabel, isCdrAnswered } from "@/hooks/use-cdrs"
import { type Did, didDestinationLabels } from "@/hooks/use-dids"
import { formatDuration } from "@/hooks/use-metrics"
import { type SipAccount, sipAuthTypeLabels, sipStatusLabels } from "@/hooks/use-sip-accounts"
import { formatDateTime } from "@/lib/format-datetime"

type ListProps = { loading: boolean; hasFilters: boolean }

export function PortalSipTable({ accounts, loading, hasFilters }: ListProps & { accounts: SipAccount[] }) {
    const { t } = useTranslation("portal")
    if (!loading && accounts.length === 0) {
        return (
            <TableEmpty
                icon={UserRoundIcon}
                title={t("sip.emptyTitle")}
                hasFilters={hasFilters}
                emptyHint={t("sip.emptyHint")}
            />
        )
    }
    return (
        <Table>
            <TableHeader>
                <TableRow>
                    <TableHead>{t("sip.account")}</TableHead>
                    <TableHead>{t("sip.authType")}</TableHead>
                    <TableHead>{t("sip.areaCode")}</TableHead>
                    <TableHead>{t("sip.status")}</TableHead>
                </TableRow>
            </TableHeader>
            <TableBody>
                {loading ? (
                    <TableSkeletonRows columns={4} rows={4} />
                ) : (
                    accounts.map((account) => (
                        <TableRow key={account.id}>
                            <TableCell className="font-mono text-xs">{account.sipUri}</TableCell>
                            <TableCell>{sipAuthTypeLabels[account.authType]}</TableCell>
                            <TableCell>{account.areaCode}</TableCell>
                            <TableCell>
                                <ToneBadge tone={statusTones[account.status]}>
                                    {sipStatusLabels[account.status]}
                                </ToneBadge>
                            </TableCell>
                        </TableRow>
                    ))
                )}
            </TableBody>
        </Table>
    )
}

export function PortalDidsTable({ dids, loading, hasFilters }: ListProps & { dids: Did[] }) {
    const { t } = useTranslation("portal")
    if (!loading && dids.length === 0) {
        return (
            <TableEmpty
                icon={PhoneIncomingIcon}
                title={t("dids.emptyTitle")}
                hasFilters={hasFilters}
                emptyHint={t("dids.emptyHint")}
            />
        )
    }
    return (
        <Table>
            <TableHeader>
                <TableRow>
                    <TableHead>{t("dids.number")}</TableHead>
                    <TableHead>{t("dids.destination")}</TableHead>
                </TableRow>
            </TableHeader>
            <TableBody>
                {loading ? (
                    <TableSkeletonRows columns={2} rows={4} />
                ) : (
                    dids.map((did) => (
                        <TableRow key={did.id}>
                            <TableCell className="font-mono text-xs font-medium">{did.number}</TableCell>
                            <TableCell className="text-muted-foreground">
                                {did.destinationType ? didDestinationLabels[did.destinationType] : "-"}
                            </TableCell>
                        </TableRow>
                    ))
                )}
            </TableBody>
        </Table>
    )
}

export function PortalCdrsTable({
    cdrs,
    loading,
    hasFilters,
    timeZone,
}: ListProps & { cdrs: Cdr[]; timeZone: string }) {
    const { t } = useTranslation("portal")
    if (!loading && cdrs.length === 0) {
        return (
            <TableEmpty
                icon={PhoneCallIcon}
                title={t("cdrs.emptyTitle")}
                hasFilters={hasFilters}
                emptyHint={t("cdrs.emptyHint")}
            />
        )
    }
    return (
        <Table>
            <TableHeader>
                <TableRow>
                    <TableHead>{t("cdrs.start")}</TableHead>
                    <TableHead>{t("cdrs.direction")}</TableHead>
                    <TableHead>{t("cdrs.source")}</TableHead>
                    <TableHead>{t("cdrs.destination")}</TableHead>
                    <TableHead>{t("cdrs.duration")}</TableHead>
                    <TableHead>{t("cdrs.result")}</TableHead>
                </TableRow>
            </TableHeader>
            <TableBody>
                {loading ? (
                    <TableSkeletonRows columns={6} rows={8} />
                ) : (
                    cdrs.map((cdr) => {
                        const answered = isCdrAnswered(cdr)
                        return (
                            <TableRow key={cdr.id}>
                                <TableCell className="whitespace-nowrap">
                                    {formatDateTime(cdr.startedAt, timeZone)}
                                </TableCell>
                                <TableCell>{cdrDirectionLabels[cdr.direction]}</TableCell>
                                <TableCell className="font-mono text-xs">{cdr.src ?? "-"}</TableCell>
                                <TableCell className="font-mono text-xs">{cdr.dst ?? "-"}</TableCell>
                                <TableCell className="font-mono text-xs">{formatDuration(cdr.duration)}</TableCell>
                                <TableCell>
                                    <ToneBadge tone={answered ? "success" : "danger"}>
                                        {answered
                                            ? t("cdrs.answered")
                                            : (cdrReasonLabel(cdr.sipCode, cdr.q850Cause) ??
                                              t("cdrs.failure", { code: cdr.sipCode }))}
                                    </ToneBadge>
                                </TableCell>
                            </TableRow>
                        )
                    })
                )}
            </TableBody>
        </Table>
    )
}

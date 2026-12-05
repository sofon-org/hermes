// Tabelas só de leitura do portal da empresa: contas SIP, DIDs e chamadas. Sem tronco, tarifa nem custo da operadora.
import { PhoneCallIcon, PhoneIncomingIcon, UserRoundIcon } from "lucide-react"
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
    if (!loading && accounts.length === 0) {
        return (
            <TableEmpty
                icon={UserRoundIcon}
                title="Nenhuma conta SIP"
                hasFilters={hasFilters}
                emptyHint="Você ainda não tem contas SIP liberadas. Fale com o administrador."
            />
        )
    }
    return (
        <Table>
            <TableHeader>
                <TableRow>
                    <TableHead>Conta</TableHead>
                    <TableHead>Autenticação</TableHead>
                    <TableHead>DDD</TableHead>
                    <TableHead>Status</TableHead>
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
    if (!loading && dids.length === 0) {
        return (
            <TableEmpty
                icon={PhoneIncomingIcon}
                title="Nenhum DID"
                hasFilters={hasFilters}
                emptyHint="Você ainda não tem DIDs liberados. Fale com o administrador."
            />
        )
    }
    return (
        <Table>
            <TableHeader>
                <TableRow>
                    <TableHead>Número</TableHead>
                    <TableHead>Destino</TableHead>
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
    if (!loading && cdrs.length === 0) {
        return (
            <TableEmpty
                icon={PhoneCallIcon}
                title="Nenhuma chamada no período"
                hasFilters={hasFilters}
                emptyHint="Não houve chamadas dos seus itens entre o início e o fim escolhidos."
            />
        )
    }
    return (
        <Table>
            <TableHeader>
                <TableRow>
                    <TableHead>Início</TableHead>
                    <TableHead>Direção</TableHead>
                    <TableHead>Origem</TableHead>
                    <TableHead>Destino</TableHead>
                    <TableHead>Duração</TableHead>
                    <TableHead>Resultado</TableHead>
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
                                            ? "Atendida"
                                            : (cdrReasonLabel(cdr.sipCode, cdr.q850Cause) ?? `Falha ${cdr.sipCode}`)}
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

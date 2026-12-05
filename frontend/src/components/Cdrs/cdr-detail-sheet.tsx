// Detalhe de uma chamada num sheet: resultado, quem ligou para quem, tenant, tronco, motivo da falha e IP que recusou.
import { ToneBadge } from "@/components/shared/badges/tone-badge"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { cdrDirectionLabels, cdrReasonLabel, isCdrAnswered } from "@/hooks/use-cdrs"
import { formatDuration } from "@/hooks/use-metrics"
import { formatCost } from "@/hooks/use-trunk-rates"
import { formatCdrTime } from "@/lib/format-datetime"
import type { CdrDetailSheetProps } from "./types"

function Row({ label, children }: { label: string; children: React.ReactNode }) {
    return (
        <div className="flex items-baseline justify-between gap-4 border-b py-2.5 last:border-b-0">
            <dt className="text-muted-foreground shrink-0 text-xs">{label}</dt>
            <dd className="min-w-0 text-right text-[13px] break-all">{children}</dd>
        </div>
    )
}

export function CdrDetailSheet({ cdr, onClose, tenantNames, tenantZones, trunkNames }: CdrDetailSheetProps) {
    const answered = cdr ? isCdrAnswered(cdr) : false
    const reason = cdr ? cdrReasonLabel(cdr.sipCode, cdr.q850Cause) : null
    return (
        <Sheet open={cdr !== null} onOpenChange={(open) => !open && onClose()}>
            <SheetContent>
                {cdr ? (
                    <>
                        <SheetHeader>
                            <SheetTitle className="flex items-center gap-2">
                                Chamada
                                <ToneBadge tone={answered ? "success" : "danger"}>
                                    {answered ? "Atendida" : "Falha"}
                                </ToneBadge>
                            </SheetTitle>
                            <SheetDescription>
                                {formatCdrTime(cdr.startedAt, cdr.tenantId, tenantZones)}
                            </SheetDescription>
                        </SheetHeader>
                        <dl className="overflow-y-auto px-4 pb-4">
                            <Row label="Direção">{cdrDirectionLabels[cdr.direction]}</Row>
                            <Row label="Origem">
                                <span className="font-mono text-xs">{cdr.src ?? "-"}</span>
                            </Row>
                            <Row label="Destino">
                                <span className="font-mono text-xs">{cdr.dst ?? "-"}</span>
                            </Row>
                            <Row label="Tenant">{cdr.tenantId ? (tenantNames.get(cdr.tenantId) ?? "-") : "-"}</Row>
                            <Row label="Tronco">{cdr.trunkId ? (trunkNames.get(cdr.trunkId) ?? "-") : "-"}</Row>
                            <Row label="Duração">{formatDuration(cdr.duration)}</Row>
                            <Row label="Custo estimado">{formatCost(cdr.estimatedCost)}</Row>
                            <Row label="Código SIP">
                                <span className="font-mono text-xs">{cdr.sipCode}</span>
                            </Row>
                            <Row label="Causa Q.850">
                                {cdr.q850Cause === null ? "-" : `${cdr.q850Cause}${reason ? ` · ${reason}` : ""}`}
                            </Row>
                            <Row label="IP que recusou">
                                <span className="font-mono text-xs">{cdr.rejectIp ?? "-"}</span>
                            </Row>
                            <Row label="Call-ID">
                                <span className="font-mono text-xs">{cdr.callId}</span>
                            </Row>
                        </dl>
                    </>
                ) : null}
            </SheetContent>
        </Sheet>
    )
}

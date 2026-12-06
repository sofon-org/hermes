// Detalhe de uma chamada num sheet: resultado, quem ligou para quem, tenant, tronco, motivo da falha e IP que recusou.
import { useTranslation } from "react-i18next"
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
    const { t } = useTranslation("cdrs")
    const answered = cdr ? isCdrAnswered(cdr) : false
    const reason = cdr ? cdrReasonLabel(cdr.sipCode, cdr.q850Cause) : null
    return (
        <Sheet open={cdr !== null} onOpenChange={(open) => !open && onClose()}>
            <SheetContent>
                {cdr ? (
                    <>
                        <SheetHeader>
                            <SheetTitle className="flex items-center gap-2">
                                {t("detail.title")}
                                <ToneBadge tone={answered ? "success" : "danger"}>
                                    {answered ? t("result.answered") : t("result.failed")}
                                </ToneBadge>
                            </SheetTitle>
                            <SheetDescription>
                                {formatCdrTime(cdr.startedAt, cdr.tenantId, tenantZones)}
                            </SheetDescription>
                        </SheetHeader>
                        <dl className="overflow-y-auto px-4 pb-4">
                            <Row label={t("detail.direction")}>{cdrDirectionLabels[cdr.direction]}</Row>
                            <Row label={t("detail.source")}>
                                <span className="font-mono text-xs">{cdr.src ?? "-"}</span>
                            </Row>
                            <Row label={t("detail.destination")}>
                                <span className="font-mono text-xs">{cdr.dst ?? "-"}</span>
                            </Row>
                            <Row label={t("detail.tenant")}>
                                {cdr.tenantId ? (tenantNames.get(cdr.tenantId) ?? "-") : "-"}
                            </Row>
                            <Row label={t("detail.trunk")}>
                                {cdr.trunkId ? (trunkNames.get(cdr.trunkId) ?? "-") : "-"}
                            </Row>
                            <Row label={t("detail.duration")}>{formatDuration(cdr.duration)}</Row>
                            <Row label={t("detail.estimatedCost")}>{formatCost(cdr.estimatedCost)}</Row>
                            <Row label={t("detail.sipCode")}>
                                <span className="font-mono text-xs">{cdr.sipCode}</span>
                            </Row>
                            <Row label={t("detail.q850")}>
                                {cdr.q850Cause === null ? "-" : `${cdr.q850Cause}${reason ? ` · ${reason}` : ""}`}
                            </Row>
                            <Row label={t("detail.rejectIp")}>
                                <span className="font-mono text-xs">{cdr.rejectIp ?? "-"}</span>
                            </Row>
                            <Row label={t("detail.callId")}>
                                <span className="font-mono text-xs">{cdr.callId}</span>
                            </Row>
                        </dl>
                    </>
                ) : null}
            </SheetContent>
        </Sheet>
    )
}

// Rede e bloqueios: IPs banidos (flood ou falhas de autenticação), quem está errando a senha e quem mais gera tráfego SIP.
// Só clientes entram aqui: o Kamailio não controla o IP das operadoras.
import { ShieldCheckIcon, ShieldOffIcon } from "lucide-react"
import { type ReactNode, useState } from "react"
import { useTranslation } from "react-i18next"
import { ToneBadge } from "@/components/shared/badges/tone-badge"
import { ConfirmDeleteDialog } from "@/components/shared/dialogs/confirm-delete-dialog"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import type { InfraHealth } from "@/hooks/use-monitoring"
import { cn } from "@/lib/utils"

type SecurityProps = {
    security: InfraHealth["security"]
    kamailio: InfraHealth["kamailio"]
    onUnban: (ip: string) => Promise<boolean>
}

function Section({
    title,
    hint,
    children,
    count,
}: {
    title: string
    hint: string
    children: ReactNode
    count: number
}) {
    return (
        <section className="space-y-2">
            <div className="flex items-baseline gap-2">
                <h3 className="text-[13px] font-medium">{title}</h3>
                <span className="text-muted-foreground text-xs tabular-nums">{count}</span>
            </div>
            <p className="text-muted-foreground text-xs">{hint}</p>
            {children}
        </section>
    )
}

function Empty({ text }: { text: string }) {
    return (
        <Card className="text-muted-foreground flex-row items-center gap-2 px-4 py-3 text-[13px]">
            <ShieldCheckIcon className="size-4 text-emerald-600 dark:text-emerald-400" />
            {text}
        </Card>
    )
}

export function InfraSecurity({ security, kamailio, onUnban }: SecurityProps) {
    const { t } = useTranslation("monitoring")
    const [target, setTarget] = useState<string | null>(null)
    return (
        <div className="grid gap-6 lg:grid-cols-3">
            <Section title={t("security.banned")} count={security.banned.length} hint={t("security.bannedHint")}>
                {security.banned.length === 0 ? (
                    <Empty text={t("security.bannedEmpty")} />
                ) : (
                    <Card className="gap-0 py-0">
                        <ul className="divide-y">
                            {security.banned.map((row) => (
                                <li key={row.ip} className="flex items-center gap-3 px-4 py-2">
                                    <ShieldOffIcon className="size-4 shrink-0 text-red-600 dark:text-red-400" />
                                    <span className="flex-1 font-mono text-[13px]">{row.ip}</span>
                                    <Button variant="outline" size="sm" onClick={() => setTarget(row.ip)}>
                                        {t("security.release")}
                                    </Button>
                                </li>
                            ))}
                        </ul>
                    </Card>
                )}
            </Section>
            <Section
                title={t("security.authFailures")}
                count={security.authFailures.length}
                hint={t("security.authHint", { limit: kamailio.authFailLimit })}
            >
                {security.authFailures.length === 0 ? (
                    <Empty text={t("security.authEmpty")} />
                ) : (
                    <Card className="gap-0 py-0">
                        <ul className="divide-y">
                            {security.authFailures.map((row) => (
                                <li key={row.ip} className="flex items-center gap-3 px-4 py-2">
                                    <span className="flex-1 font-mono text-[13px]">{row.ip}</span>
                                    <span className="text-muted-foreground text-xs tabular-nums">
                                        {row.failures} / {kamailio.authFailLimit}
                                    </span>
                                    {row.blocked ? (
                                        <>
                                            <ToneBadge tone="danger">{t("security.blocked")}</ToneBadge>
                                            <Button variant="outline" size="sm" onClick={() => setTarget(row.ip)}>
                                                {t("security.release")}
                                            </Button>
                                        </>
                                    ) : (
                                        <ToneBadge tone="warning">{t("security.warning")}</ToneBadge>
                                    )}
                                </li>
                            ))}
                        </ul>
                    </Card>
                )}
            </Section>
            <Section
                title={t("security.traffic")}
                count={security.traffic.length}
                hint={t("security.trafficHint", { limit: kamailio.pikeMaxHits ?? "-" })}
            >
                {security.traffic.length === 0 ? (
                    <Empty text={t("security.trafficEmpty")} />
                ) : (
                    <Card className="gap-0 py-0">
                        <ul className="divide-y">
                            {security.traffic.map((row) => {
                                const percent = kamailio.pikeMaxHits
                                    ? Math.min(100, (row.hits / kamailio.pikeMaxHits) * 100)
                                    : 0
                                return (
                                    <li key={row.ip} className="flex items-center gap-3 px-4 py-2">
                                        <span className="w-32 shrink-0 font-mono text-[13px]">{row.ip}</span>
                                        <div className="bg-muted h-1.5 flex-1 overflow-hidden rounded-full">
                                            <div
                                                className={cn(
                                                    "h-full rounded-full",
                                                    percent >= 75
                                                        ? "bg-red-500"
                                                        : percent >= 50
                                                          ? "bg-amber-500"
                                                          : "bg-emerald-500",
                                                )}
                                                style={{ width: `${percent}%` }}
                                            />
                                        </div>
                                        <span className="text-muted-foreground w-8 text-right text-xs tabular-nums">
                                            {row.hits}
                                        </span>
                                        {row.banned ? (
                                            <ToneBadge tone="danger">{t("security.bannedBadge")}</ToneBadge>
                                        ) : null}
                                    </li>
                                )
                            })}
                        </ul>
                    </Card>
                )}
            </Section>
            <ConfirmDeleteDialog
                open={target !== null}
                onOpenChange={(open) => !open && setTarget(null)}
                title={t("security.confirmTitle", { ip: target ?? "" })}
                description={t("security.confirmDescription")}
                confirmLabel={t("security.release")}
                onConfirm={() => (target ? onUnban(target) : Promise.resolve(false))}
            />
        </div>
    )
}

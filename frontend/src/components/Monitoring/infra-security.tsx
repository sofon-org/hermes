// Rede e bloqueios: IPs banidos (flood ou falhas de autenticação), quem está errando a senha e quem mais gera tráfego SIP.
// Só clientes entram aqui: o Kamailio não controla o IP das operadoras.
import { ShieldCheckIcon, ShieldOffIcon } from "lucide-react"
import { type ReactNode, useState } from "react"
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
    const [target, setTarget] = useState<string | null>(null)
    return (
        <div className="grid gap-6 lg:grid-cols-3">
            <Section
                title="IPs banidos"
                count={security.banned.length}
                hint="Flood de requisições: o IP fica 5 min sem resposta. Também cai aqui quem passou do limite de senha errada."
            >
                {security.banned.length === 0 ? (
                    <Empty text="Nenhum IP banido agora" />
                ) : (
                    <Card className="gap-0 py-0">
                        <ul className="divide-y">
                            {security.banned.map((row) => (
                                <li key={row.ip} className="flex items-center gap-3 px-4 py-2">
                                    <ShieldOffIcon className="size-4 shrink-0 text-red-600 dark:text-red-400" />
                                    <span className="flex-1 font-mono text-[13px]">{row.ip}</span>
                                    <Button variant="outline" size="sm" onClick={() => setTarget(row.ip)}>
                                        Liberar
                                    </Button>
                                </li>
                            ))}
                        </ul>
                    </Card>
                )}
            </Section>
            <Section
                title="Falhas de autenticação"
                count={security.authFailures.length}
                hint={`Senha errada por IP nos últimos 15 min. Passou de ${kamailio.authFailLimit}, o IP fica bloqueado até a contagem expirar.`}
            >
                {security.authFailures.length === 0 ? (
                    <Empty text="Nenhuma falha recente" />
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
                                            <ToneBadge tone="danger">Bloqueado</ToneBadge>
                                            <Button variant="outline" size="sm" onClick={() => setTarget(row.ip)}>
                                                Liberar
                                            </Button>
                                        </>
                                    ) : (
                                        <ToneBadge tone="warning">Atenção</ToneBadge>
                                    )}
                                </li>
                            ))}
                        </ul>
                    </Card>
                )}
            </Section>
            <Section
                title="Tráfego por IP"
                count={security.traffic.length}
                hint={`Requisições SIP por IP de cliente na janela atual. O limite é ${kamailio.pikeMaxHits ?? "-"} a cada 2 s; acima disso o IP é banido.`}
            >
                {security.traffic.length === 0 ? (
                    <Empty text="Sem tráfego de clientes agora" />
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
                                        {row.banned ? <ToneBadge tone="danger">Banido</ToneBadge> : null}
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
                title={`Liberar ${target ?? ""}?`}
                description="O IP volta a ser atendido e as falhas de autenticação dele são zeradas. Se for um ataque, ele será banido de novo."
                confirmLabel="Liberar"
                onConfirm={() => (target ? onUnban(target) : Promise.resolve(false))}
            />
        </div>
    )
}

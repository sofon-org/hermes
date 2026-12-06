// Tela final do cadastro guiado: comprovante da empresa criada, com confete, dados de acesso, o que foi feito e próximas ações.
import { Link } from "@tanstack/react-router"
import type { LucideIcon } from "lucide-react"
import { ArrowRightIcon, BuildingIcon, CheckIcon, GlobeIcon, KeyRoundIcon, PhoneIcon, UserIcon } from "lucide-react"
import { motion, useReducedMotion } from "motion/react"
import { useState } from "react"
import { useTranslation } from "react-i18next"
import { SecretRevealDialog } from "@/components/shared/dialogs/secret-reveal-dialog"
import { Confetti } from "@/components/shared/effects/confetti"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardFooter } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import type { OnboardingSuccessProps } from "./types"

const EASE = [0.22, 1, 0.36, 1] as const

function SummaryRow({ icon: Icon, label, value }: { icon: LucideIcon; label: string; value: string }) {
    return (
        <div className="flex items-center gap-3 py-2.5">
            <span className="bg-muted text-muted-foreground grid size-8 shrink-0 place-items-center rounded-lg">
                <Icon className="size-4" />
            </span>
            <dt className="text-muted-foreground w-24 shrink-0 text-xs">{label}</dt>
            <dd className="min-w-0 flex-1 text-right font-mono text-xs break-all">{value}</dd>
        </div>
    )
}

export function OnboardingSuccess({ result, companyName }: OnboardingSuccessProps) {
    const { t } = useTranslation("onboarding")
    const reduce = useReducedMotion()
    const [secretOpen, setSecretOpen] = useState(true)
    const domain = result.account?.sipUri.split("@")[1] ?? ""

    return (
        <motion.div
            initial={reduce ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25, ease: EASE }}
            className="mx-auto w-full max-w-xl"
        >
            <Confetti run />
            <Card className="gap-0 rounded-2xl py-0">
                <div className="from-primary/20 to-primary/0 flex flex-col items-center gap-3 bg-gradient-to-b px-6 pt-8 pb-6 text-center">
                    <motion.span
                        initial={reduce ? false : { scale: 0.4, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        transition={{ type: "spring", stiffness: 380, damping: 18 }}
                        className="flex size-16 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-600 ring-8 ring-emerald-500/10 dark:text-emerald-400"
                    >
                        <CheckIcon className="size-8" strokeWidth={2.5} />
                    </motion.span>
                    <Badge className="bg-emerald-500/20 text-emerald-700 dark:text-emerald-300">
                        {t("success.badge")}
                    </Badge>
                    <div className="space-y-1">
                        <h2 className="text-xl font-semibold tracking-tight">
                            {t("success.title", { name: companyName || t("success.fallbackName") })}
                        </h2>
                        <p className="text-muted-foreground text-[13px]">{t("success.subtitle")}</p>
                    </div>
                </div>
                <Separator />
                <CardContent className="px-6 py-5">
                    <section className="space-y-1">
                        <h3 className="text-sm font-medium">{t("success.summary")}</h3>
                        <dl className="divide-y">
                            <SummaryRow icon={BuildingIcon} label={t("success.company")} value={companyName} />
                            {domain ? (
                                <SummaryRow icon={GlobeIcon} label={t("success.sipDomain")} value={domain} />
                            ) : null}
                            {result.account ? (
                                <SummaryRow
                                    icon={UserIcon}
                                    label={t("success.account")}
                                    value={result.account.username}
                                />
                            ) : null}
                            {result.didNumber ? (
                                <SummaryRow icon={PhoneIcon} label={t("success.number")} value={result.didNumber} />
                            ) : null}
                        </dl>
                    </section>
                </CardContent>
                <CardFooter className="bg-muted/40 flex-wrap justify-between gap-2 border-t px-6 py-4">
                    {result.password ? (
                        <Button variant="ghost" onClick={() => setSecretOpen(true)}>
                            <KeyRoundIcon />
                            {t("success.viewPassword")}
                        </Button>
                    ) : (
                        <span />
                    )}
                    <div className="flex flex-wrap gap-2">
                        <Button variant="outline" onClick={() => window.location.reload()}>
                            {t("success.another")}
                        </Button>
                        <Button render={<Link to="/tenants/$tenantId" params={{ tenantId: result.tenantId }} />}>
                            {t("success.open")}
                            <ArrowRightIcon />
                        </Button>
                    </div>
                </CardFooter>
            </Card>
            {result.password ? (
                <SecretRevealDialog
                    open={secretOpen}
                    onOpenChange={setSecretOpen}
                    title={t("success.secretTitle")}
                    subject={result.account?.sipUri ?? ""}
                    secret={result.password}
                    username={result.account?.username}
                    host={domain || undefined}
                />
            ) : null}
        </motion.div>
    )
}

// Painel decorativo do login (só desktop): fluxo empresa, Hermes e operadora, com pulso discreto na linha, sobre o
// fundo sunset (`SunsetBackdrop`, claro e escuro). Fluxo e frase ficam nas bordas para o sol aparecer inteiro no meio.
import { BuildingIcon, RadioTowerIcon } from "lucide-react"
import { motion, useReducedMotion } from "motion/react"
import { useTranslation } from "react-i18next"
import { SunsetBackdrop } from "@/components/shared/effects/sunset-backdrop"
import { BrandLogo } from "@/components/shared/layout/brand-logo"
import { cn } from "@/lib/utils"

// label e hint são chaves do namespace auth (traduzidas na renderização); "Hermes" é nome próprio
const nodes = [
    { icon: BuildingIcon, label: "showcase.companies", hint: "showcase.companiesHint" },
    { icon: null, label: null, hint: "showcase.hermesHint", main: true },
    { icon: RadioTowerIcon, label: "showcase.carriers", hint: "showcase.carriersHint" },
] as const

export function LoginShowcase() {
    const { t } = useTranslation("auth")
    const reduce = useReducedMotion()
    return (
        <aside className="bg-muted relative isolate hidden overflow-hidden rounded-3xl border lg:flex lg:flex-col lg:justify-between lg:p-10">
            <SunsetBackdrop />
            <div className="relative">
                <p className="text-muted-foreground text-sm">{t("showcase.tagline")}</p>
                <div className="mt-8 flex items-stretch justify-center gap-0">
                    {nodes.map((node, i) => (
                        <div key={node.hint} className="flex items-center self-stretch">
                            <motion.div
                                initial={{ opacity: 0, y: reduce ? 0 : 10 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ delay: 0.15 + i * 0.12, duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                                className={cn(
                                    "flex min-h-32 w-36 flex-col items-center justify-center gap-2 self-stretch rounded-2xl border p-4 text-center backdrop-blur-sm",
                                    "main" in node ? "bg-background shadow-sm" : "bg-background/75",
                                )}
                            >
                                {node.icon ? (
                                    <span className="bg-muted grid size-9 place-items-center rounded-xl">
                                        <node.icon className="size-4" />
                                    </span>
                                ) : (
                                    <BrandLogo className="w-24" />
                                )}
                                {node.label ? <span className="text-sm font-medium">{t(node.label)}</span> : null}
                                <span className="text-muted-foreground text-xs">{t(node.hint)}</span>
                            </motion.div>
                            {i < nodes.length - 1 ? (
                                <span className="bg-border relative mx-1 h-px w-10 overflow-hidden">
                                    {reduce ? null : (
                                        <motion.span
                                            className="bg-primary absolute inset-y-0 w-4"
                                            animate={{ x: [-16, 40] }}
                                            transition={{
                                                duration: 1.8,
                                                repeat: Number.POSITIVE_INFINITY,
                                                ease: "linear",
                                                delay: i * 0.6,
                                            }}
                                        />
                                    )}
                                </span>
                            ) : null}
                        </div>
                    ))}
                </div>
            </div>
            <div className="relative max-w-sm">
                <h2 className="text-xl font-semibold tracking-tight">{t("showcase.headline")}</h2>
                <p className="text-muted-foreground mt-2 text-sm">{t("showcase.description")}</p>
            </div>
        </aside>
    )
}

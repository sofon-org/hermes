// Painel decorativo do login (só desktop): fluxo empresa, Hermes e operadora, com pulso discreto na linha.
import { BuildingIcon, PhoneCallIcon, RadioTowerIcon } from "lucide-react"
import { motion, useReducedMotion } from "motion/react"
import { cn } from "@/lib/utils"

const nodes = [
    { icon: BuildingIcon, label: "Empresas", hint: "ramais e números" },
    { icon: PhoneCallIcon, label: "Hermes", hint: "roteamento e CDR", main: true },
    { icon: RadioTowerIcon, label: "Operadoras", hint: "troncos e tarifas" },
] as const

export function LoginShowcase() {
    const reduce = useReducedMotion()
    return (
        <aside className="bg-muted/40 relative hidden overflow-hidden rounded-3xl border lg:flex lg:flex-col lg:justify-between lg:p-10">
            <div
                aria-hidden
                className="text-foreground/[0.07] pointer-events-none absolute inset-0 [background-image:radial-gradient(currentColor_1px,transparent_1px)] [mask-image:radial-gradient(ellipse_at_center,black_30%,transparent_75%)] [background-size:22px_22px]"
            />
            <div
                aria-hidden
                className="bg-primary/15 pointer-events-none absolute -right-24 -bottom-24 size-96 rounded-full blur-3xl"
            />
            <p className="text-muted-foreground relative text-sm">SIP trunking para provedores</p>
            <div className="relative flex items-center justify-center gap-0">
                {nodes.map((node, i) => (
                    <div key={node.label} className="flex items-center">
                        <motion.div
                            initial={{ opacity: 0, y: reduce ? 0 : 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: 0.15 + i * 0.12, duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                            className={cn(
                                "flex w-36 flex-col items-center gap-2 rounded-2xl border p-4 text-center",
                                "main" in node ? "bg-background shadow-sm" : "bg-background/60",
                            )}
                        >
                            <span
                                className={cn(
                                    "grid size-9 place-items-center rounded-xl",
                                    "main" in node ? "bg-primary text-primary-foreground" : "bg-muted",
                                )}
                            >
                                <node.icon className="size-4" />
                            </span>
                            <span className="text-sm font-medium">{node.label}</span>
                            <span className="text-muted-foreground text-xs">{node.hint}</span>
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
            <div className="relative max-w-sm">
                <h2 className="text-xl font-semibold tracking-tight">
                    Do cadastro da empresa à chamada, num só lugar.
                </h2>
                <p className="text-muted-foreground mt-2 text-sm">
                    Empresas, números, operadoras e o histórico de chamadas, com os erros de SIP explicados em
                    português.
                </p>
            </div>
        </aside>
    )
}

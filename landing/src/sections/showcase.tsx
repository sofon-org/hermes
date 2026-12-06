// O painel de verdade: prints reais com dados de demonstração, trocados por abas sem pular o layout.
import { motion, useReducedMotion } from "motion/react"
import { useState } from "react"
import { ScreenFrame } from "@/components/screen-frame"
import { Section } from "@/components/section"
import { ThemedScreen } from "@/components/themed-screen"
import { useLang } from "@/lib/i18n"
import { cn } from "@/lib/utils"

const ids = ["chamadas", "contas", "empresas"] as const

export function Showcase() {
    const { c } = useLang()
    const reduceMotion = useReducedMotion()
    const slide = reduceMotion ? { duration: 0 } : { type: "spring" as const, stiffness: 420, damping: 36 }
    const [active, setActive] = useState<(typeof ids)[number]>(ids[0])
    const screens = ids.map((id) => ({ id, ...c.showcase.screens[id] }))
    return (
        <Section id="painel" title={c.showcase.title} lead={c.showcase.lead}>
            <div className="grid items-start gap-8 lg:grid-cols-[18rem_1fr]">
                <div role="tablist" aria-label={c.showcase.tablist} className="border-border flex flex-col border-l">
                    {screens.map((screen) => (
                        <button
                            key={screen.id}
                            type="button"
                            role="tab"
                            id={`tab-${screen.id}`}
                            aria-selected={active === screen.id}
                            aria-controls="screen-view"
                            onClick={() => setActive(screen.id)}
                            className={cn(
                                "relative -ml-px rounded-r-lg py-3.5 pr-4 pl-5 text-left transition-colors duration-300 outline-none",
                                "focus-visible:ring-primary/50 focus-visible:ring-2 focus-visible:ring-inset",
                                active !== screen.id && "text-muted-foreground hover:bg-foreground/[0.03]",
                            )}
                        >
                            {active === screen.id ? (
                                <>
                                    <motion.span
                                        aria-hidden
                                        layoutId="showcase-tab-bg"
                                        transition={slide}
                                        className="from-primary/10 absolute inset-0 rounded-r-lg bg-gradient-to-r to-transparent"
                                    />
                                    <motion.span
                                        aria-hidden
                                        layoutId="showcase-tab-bar"
                                        transition={slide}
                                        className="bg-primary absolute inset-y-0 left-0 w-0.5 rounded-full"
                                    />
                                </>
                            ) : null}
                            <span
                                className={cn(
                                    "relative block text-sm font-semibold transition-colors",
                                    active === screen.id ? "text-primary" : "text-foreground",
                                )}
                            >
                                {screen.title}
                            </span>
                            <span className="relative mt-1 block text-sm leading-relaxed">{screen.text}</span>
                        </button>
                    ))}
                </div>
                <ScreenFrame>
                    <div
                        id="screen-view"
                        role="tabpanel"
                        aria-labelledby={`tab-${active}`}
                        className="relative aspect-[1470/640]"
                    >
                        {screens.map((screen) => (
                            <ThemedScreen
                                key={screen.id}
                                id={screen.id}
                                alt={screen.alt}
                                loading="lazy"
                                className={cn(
                                    "absolute inset-0 size-full transition-opacity duration-300 motion-reduce:transition-none",
                                    active === screen.id ? "opacity-100" : "pointer-events-none opacity-0",
                                )}
                            />
                        ))}
                    </div>
                </ScreenFrame>
            </div>
        </Section>
    )
}

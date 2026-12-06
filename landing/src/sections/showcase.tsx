// O painel de verdade: prints reais com dados de demonstração, trocados por abas sem pular o layout.
import { useState } from "react"
import { ScreenFrame } from "@/components/screen-frame"
import { Section } from "@/components/section"
import { ThemedScreen } from "@/components/themed-screen"
import { useLang } from "@/lib/i18n"
import { cn } from "@/lib/utils"

const ids = ["chamadas", "contas", "empresas"] as const

export function Showcase() {
    const { c } = useLang()
    const [active, setActive] = useState<(typeof ids)[number]>(ids[0])
    const screens = ids.map((id) => ({ id, ...c.showcase.screens[id] }))
    return (
        <Section id="painel" title={c.showcase.title} lead={c.showcase.lead}>
            <div className="grid items-start gap-8 lg:grid-cols-[18rem_1fr]">
                <div role="tablist" aria-label={c.showcase.tablist} className="flex flex-col gap-2">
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
                                "rounded-xl border p-4 text-left transition-colors",
                                active === screen.id
                                    ? "border-primary/50 bg-card"
                                    : "text-muted-foreground hover:bg-card/60 border-transparent",
                            )}
                        >
                            <span className="text-foreground block text-sm font-semibold">{screen.title}</span>
                            <span className="mt-1 block text-sm">{screen.text}</span>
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

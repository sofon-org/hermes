// Fundo "sunset" do MagicUI Dither, nos dois temas: escuro usa a paleta original do efeito; claro usa uma paleta creme
// (mesma estrutura, tons do fundo ao sol). Preenche o pai posicionado (`relative isolate`). Usado no login e no 404.
import { useReducedMotion } from "motion/react"
import { useIsDark } from "@/components/shared/layout/theme-toggle"
import { Dither } from "@/components/ui/dither"
import { cn } from "@/lib/utils"

// do fundo (mais escuro) ao sol (mais brilhante), como a paleta original do sunset
const SUNSET_LIGHT = ["#fbf1c7", "#f1dfb0", "#e48fae", "#f97316", "#fbbf24"] as const

// dunes quente (areia e calor): do fundo à crista, marrom-escuro a laranja no escuro, creme a laranja no claro
const DUNES_DARK = ["#1a120d", "#241811", "#3a2415", "#6b3a1c", "#c2571a", "#fb923c"] as const
const DUNES_LIGHT = ["#fbf3e6", "#f5e6cf", "#efd3ac", "#f2b277", "#ea7a2c", "#c2410c"] as const

const PATTERNS = {
    sunset: { dark: undefined, light: SUNSET_LIGHT, speed: 0.6 },
    dunes: { dark: DUNES_DARK, light: DUNES_LIGHT, speed: 1 },
} as const

export function SunsetBackdrop({
    className,
    pattern = "sunset",
}: {
    className?: string
    pattern?: keyof typeof PATTERNS
}) {
    const dark = useIsDark()
    const reduce = useReducedMotion()
    const spec = PATTERNS[pattern]
    return (
        <>
            <Dither
                key={`${pattern}-${dark ? "dark" : "light"}`}
                pattern={pattern}
                colors={dark ? spec.dark : spec.light}
                dotSize={2}
                speed={reduce ? 0 : spec.speed}
                aria-hidden
                className={cn("absolute inset-0 -z-10", className)}
            />
            {/* esmaece o chão do pôr do sol na cor do tema, para o texto do rodapé ler bem */}
            <div
                aria-hidden
                className="from-background/95 via-background/60 pointer-events-none absolute inset-x-0 bottom-0 -z-10 h-1/3 bg-gradient-to-t to-transparent"
            />
        </>
    )
}

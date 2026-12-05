// Superfície tonal: card ou bloco inteiro pintado pelo estado (fundo chapado, texto, texto secundário, destaque e linha).
// Mesmos tons do ToneBadge. Classes escritas por extenso de propósito: o Tailwind só gera o que acha literal no código.
import type { Tone } from "@/components/shared/badges/tone-badge"

export type ToneSurface = {
    // fundo chapado + texto principal; o hover pede `group` no elemento clicável
    surface: string
    // troca o token --muted-foreground só dentro do container: telefone, ícones e rótulos puxam pro tom sem tocar em cada filho
    muted: string
    // texto de destaque dentro da superfície (relógio, contador): um passo mais forte que o texto, mesmo tom
    accent: string
    // borda, divisória ou tracejado (`before:` ou `border-`) no mesmo tom
    line: string
}

// Botão (`variant="outline"`) em alerta: âmbar com hover próprio, sem `group`. Usado nas linhas do card do ERP e nos
// botões da empresa no atendimento, para o mesmo alerta ter a mesma cara.
export const warningButton =
    "border-transparent bg-amber-500/10 text-amber-600 hover:bg-amber-500/20 hover:text-amber-600 focus-visible:border-amber-500/40 focus-visible:ring-amber-500/30 aria-expanded:bg-amber-500/20 aria-expanded:text-amber-600 dark:bg-amber-500/20 dark:text-amber-300 dark:aria-expanded:bg-amber-500/30 dark:aria-expanded:text-amber-300 dark:focus-visible:ring-amber-500/30 dark:hover:bg-amber-500/30 dark:hover:text-amber-300"

export const toneSurfaces: Record<Tone, ToneSurface> = {
    warning: {
        surface:
            "bg-amber-500/12 text-amber-900 group-hover:bg-amber-500/20 dark:bg-amber-400/8 dark:text-amber-200 dark:group-hover:bg-amber-400/14",
        muted: "[--muted-foreground:color-mix(in_oklab,var(--color-amber-900)_65%,transparent)] dark:[--muted-foreground:color-mix(in_oklab,var(--color-amber-200)_65%,transparent)]",
        accent: "text-amber-700 dark:text-amber-300",
        line: "border-amber-600/50 before:border-amber-600/50 dark:border-amber-400/30 dark:before:border-amber-400/30",
    },
    danger: {
        surface:
            "bg-red-500/10 text-red-900 group-hover:bg-red-500/18 dark:bg-red-400/8 dark:text-red-200 dark:group-hover:bg-red-400/14",
        muted: "[--muted-foreground:color-mix(in_oklab,var(--color-red-900)_65%,transparent)] dark:[--muted-foreground:color-mix(in_oklab,var(--color-red-200)_65%,transparent)]",
        accent: "text-red-700 dark:text-red-300",
        line: "border-red-600/40 before:border-red-600/40 dark:border-red-400/40 dark:before:border-red-400/40",
    },
    success: {
        surface:
            "bg-emerald-500/10 text-emerald-900 group-hover:bg-emerald-500/18 dark:bg-emerald-400/8 dark:text-emerald-200 dark:group-hover:bg-emerald-400/14",
        muted: "[--muted-foreground:color-mix(in_oklab,var(--color-emerald-900)_65%,transparent)] dark:[--muted-foreground:color-mix(in_oklab,var(--color-emerald-200)_65%,transparent)]",
        accent: "text-emerald-700 dark:text-emerald-300",
        line: "border-emerald-600/40 before:border-emerald-600/40 dark:border-emerald-400/40 dark:before:border-emerald-400/40",
    },
    info: {
        surface:
            "bg-sky-500/10 text-sky-900 group-hover:bg-sky-500/18 dark:bg-sky-400/8 dark:text-sky-200 dark:group-hover:bg-sky-400/14",
        muted: "[--muted-foreground:color-mix(in_oklab,var(--color-sky-900)_65%,transparent)] dark:[--muted-foreground:color-mix(in_oklab,var(--color-sky-200)_65%,transparent)]",
        accent: "text-sky-700 dark:text-sky-300",
        line: "border-sky-600/40 before:border-sky-600/40 dark:border-sky-400/40 dark:before:border-sky-400/40",
    },
    // estado normal: superfície neutra chapada, sem trocar texto (no claro, o mesmo tom da sidebar)
    neutral: {
        surface: "bg-sidebar group-hover:bg-sidebar-accent dark:bg-card dark:group-hover:bg-muted/70",
        muted: "",
        accent: "text-muted-foreground",
        line: "border-foreground/20 before:border-foreground/20",
    },
}

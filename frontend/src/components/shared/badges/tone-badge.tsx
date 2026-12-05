// Selo com tom semântico: fundo e borda da mesma cor (verde = ok, vermelho = problema, âmbar = atenção, azul = em curso).
import type { ComponentProps } from "react"
import { Badge } from "@/components/ui/badge"
import type { RecordStatus } from "@/lib/record-status"
import { cn } from "@/lib/utils"

export type Tone = "success" | "danger" | "warning" | "info" | "neutral"

// Fundo e borda com a mesma cor e opacidade. `bg-clip-padding` impede o fundo de passar por baixo da borda, senão a borda
// (translúcida) soma com o fundo e aparece mais forte que o miolo.
// Exportado para chips que não são Badge (ícone redondo, aviso): mesma cor de fundo e texto em todo o app.
export const toneClasses: Record<Tone, string> = {
    success: "bg-emerald-500/12 text-emerald-700 dark:bg-emerald-400/14 dark:text-emerald-300",
    danger: "bg-red-500/12 text-red-700 dark:bg-red-400/14 dark:text-red-300",
    warning: "bg-amber-500/14 text-amber-800 dark:bg-amber-400/14 dark:text-amber-300",
    info: "bg-sky-500/12 text-sky-700 dark:bg-sky-400/14 dark:text-sky-300",
    neutral: "bg-muted text-muted-foreground",
}

// Versão opaca (`solid`): a cor é misturada com o fundo da tela em vez de transparente, para selo sobre imagem ou doodle (chat).
const solidToneClasses: Record<Tone, string> = {
    success:
        "border-transparent bg-[color-mix(in_oklab,var(--color-emerald-500)_20%,var(--background))] text-emerald-700 dark:bg-[color-mix(in_oklab,var(--color-emerald-400)_20%,var(--background))] dark:text-emerald-200",
    danger: "border-transparent bg-[color-mix(in_oklab,var(--color-red-500)_20%,var(--background))] text-red-700 dark:bg-[color-mix(in_oklab,var(--color-red-400)_20%,var(--background))] dark:text-red-200",
    warning:
        "border-transparent bg-[color-mix(in_oklab,var(--color-amber-500)_20%,var(--background))] text-amber-700 dark:bg-[color-mix(in_oklab,var(--color-amber-400)_20%,var(--background))] dark:text-amber-200",
    info: "border-transparent bg-[color-mix(in_oklab,var(--color-sky-500)_20%,var(--background))] text-sky-700 dark:bg-[color-mix(in_oklab,var(--color-sky-400)_20%,var(--background))] dark:text-sky-200",
    neutral: toneClasses.neutral,
}

// Status de cadastro (usuário, time, departamento, empresa...): ativo verde, bloqueado âmbar, inativo vermelho.
export const statusTones: Record<RecordStatus, Tone> = { active: "success", blocked: "warning", inactive: "danger" }

export function ToneBadge({
    tone,
    solid,
    className,
    ...props
}: ComponentProps<typeof Badge> & { tone: Tone; solid?: boolean }) {
    return (
        <Badge
            variant="outline"
            className={cn(
                "gap-1.5 border-transparent before:size-1.5 before:shrink-0 before:rounded-full before:bg-current",
                (solid ? solidToneClasses : toneClasses)[tone],
                className,
            )}
            {...props}
        />
    )
}

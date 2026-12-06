// Requisitos da senha do primeiro acesso, avaliados a cada tecla: mínimo de caracteres (o mesmo que a API exige) e as
// duas digitações iguais. Neutro enquanto o campo está vazio, verde quando cumpre, vermelho só no "não conferem".
import { CheckIcon, CircleIcon, XIcon } from "lucide-react"
import { useTranslation } from "react-i18next"
import { cn } from "@/lib/utils"

type State = "idle" | "ok" | "fail"

function Rule({ state, children }: { state: State; children: React.ReactNode }) {
    const Icon = state === "ok" ? CheckIcon : state === "fail" ? XIcon : CircleIcon
    return (
        <li
            className={cn(
                "flex items-center gap-2 text-xs transition-colors",
                state === "ok" && "text-emerald-600 dark:text-emerald-400",
                state === "fail" && "text-destructive",
                state === "idle" && "text-muted-foreground",
            )}
        >
            <Icon className={cn("size-3.5 shrink-0", state === "idle" && "mx-[3px] size-2")} aria-hidden />
            {children}
        </li>
    )
}

export function PasswordChecklist({ password, confirm, min }: { password: string; confirm: string; min: number }) {
    const { t } = useTranslation("auth")
    const lengthState: State = password.length >= min ? "ok" : "idle"
    const matchState: State = !confirm ? "idle" : confirm === password && password ? "ok" : "fail"
    return (
        <ul className="flex flex-col gap-1.5" aria-live="polite">
            <Rule state={lengthState}>{t("setup.rules.length", { count: min })}</Rule>
            <Rule state={matchState}>{t("setup.rules.match")}</Rule>
        </ul>
    )
}

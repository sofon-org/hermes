// Faixa fixa sob a barra do topo enquanto o checklist de montar um cliente não termina: leva ao próximo passo de qualquer tela, sem voltar ao painel.
import { useQueryClient } from "@tanstack/react-query"
import { Link } from "@tanstack/react-router"
import { ArrowRightIcon } from "lucide-react"
import { useEffect } from "react"
import { useTranslation } from "react-i18next"
import { useSetupChecklist } from "@/hooks/use-dashboard"

export function SetupNextBar() {
    const { t } = useTranslation("dashboard")
    const queryClient = useQueryClient()
    const { steps } = useSetupChecklist()

    // qualquer criação concluída pode ter fechado um passo: refaz a conta
    useEffect(
        () =>
            queryClient.getMutationCache().subscribe((event) => {
                if (event.type === "updated" && event.action.type === "success") {
                    queryClient.invalidateQueries({ queryKey: ["dashboard", "setup"] })
                }
            }),
        [queryClient],
    )

    const next = steps.find((step) => !step.done)
    if (!next) return null
    const done = steps.length - steps.filter((step) => !step.done).length

    return (
        <Link
            to={next.to}
            className="bg-primary/5 hover:bg-primary/10 flex items-center gap-3 border-b px-4 py-2 text-[13px] transition-colors"
        >
            <span className="text-muted-foreground text-xs tabular-nums">
                {t("setup.title")} · {t("setup.progress", { done, total: steps.length })}
            </span>
            <span className="font-medium">{t(`setup.steps.${next.id}.label`)}</span>
            <ArrowRightIcon className="text-primary ml-auto size-4" />
        </Link>
    )
}

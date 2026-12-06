// Checklist de montar um cliente que liga: o primeiro passo pendente vira o botão de ação. O painel só o mostra enquanto falta algo.
import { Link } from "@tanstack/react-router"
import { CheckIcon, CircleCheckBigIcon } from "lucide-react"
import { useTranslation } from "react-i18next"
import { toneClasses } from "@/components/shared/badges/tone-badge"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"
import type { SetupChecklistProps } from "./types"

export function SetupChecklist({ steps, loading }: SetupChecklistProps) {
    const { t } = useTranslation("dashboard")
    const done = steps.filter((step) => step.done).length
    const next = steps.find((step) => !step.done)

    return (
        <section className="bg-card/40 overflow-hidden rounded-xl border">
            <header className="flex items-center justify-between border-b px-4 py-2.5">
                <h2 className="text-[13px] font-medium">{t("setup.title")}</h2>
                {loading ? null : (
                    <span className="text-muted-foreground text-xs tabular-nums">
                        {t("setup.progress", { done, total: steps.length })}
                    </span>
                )}
            </header>
            {loading ? (
                <div className="space-y-2 p-4">
                    {["a", "b", "c", "d", "e"].map((key) => (
                        <Skeleton key={key} className="h-8 w-full rounded-lg" />
                    ))}
                </div>
            ) : (
                <>
                    <ol className="divide-y">
                        {steps.map((step) => (
                            <li key={step.id} className="flex items-start gap-3 px-4 py-2.5">
                                <span
                                    className={cn(
                                        "mt-0.5 grid size-5 shrink-0 place-items-center rounded-full border",
                                        step.done ? cn("border-transparent", toneClasses.success) : "border-dashed",
                                    )}
                                >
                                    {step.done ? <CheckIcon className="size-3" /> : null}
                                </span>
                                <div className="min-w-0">
                                    <p
                                        className={cn(
                                            "text-[13px]",
                                            step.done && "text-muted-foreground line-through decoration-1",
                                        )}
                                    >
                                        {t(`setup.steps.${step.id}.label`)}
                                    </p>
                                    {step.done ? null : (
                                        <p className="text-muted-foreground text-xs">
                                            {t(`setup.steps.${step.id}.hint`)}
                                        </p>
                                    )}
                                </div>
                            </li>
                        ))}
                    </ol>
                    {steps.length === 0 ? (
                        <p className="text-muted-foreground p-4 text-xs">{t("setup.error")}</p>
                    ) : next ? (
                        <footer className="border-t p-3">
                            <Button size="sm" className="w-full" render={<Link to={next.to} />}>
                                {t(`setup.steps.${next.id}.label`)}
                            </Button>
                        </footer>
                    ) : (
                        <footer className="text-muted-foreground flex items-center gap-2 border-t px-4 py-3 text-xs">
                            <CircleCheckBigIcon className="size-4 text-emerald-500" />
                            {t("setup.allDone")}
                        </footer>
                    )}
                </>
            )}
        </section>
    )
}

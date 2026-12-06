// Checklist de montar um cliente que liga: o primeiro passo pendente fica destacado e cada linha pendente é um link. O painel só o mostra enquanto falta algo.
import { Link } from "@tanstack/react-router"
import { CheckIcon, ChevronRightIcon, CircleCheckBigIcon } from "lucide-react"
import { useTranslation } from "react-i18next"
import { toneClasses } from "@/components/shared/badges/tone-badge"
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
            ) : steps.length === 0 ? (
                <p className="text-muted-foreground p-4 text-xs">{t("setup.error")}</p>
            ) : (
                <>
                    <ol className="divide-y">
                        {steps.map((step, index) => {
                            const isNext = step.id === next?.id
                            const body = (
                                <>
                                    <span
                                        className={cn(
                                            "grid size-6 shrink-0 place-items-center rounded-full border text-xs tabular-nums",
                                            step.done && cn("border-transparent", toneClasses.success),
                                            isNext && "bg-primary text-primary-foreground border-transparent",
                                            !(step.done || isNext) && "text-muted-foreground",
                                        )}
                                    >
                                        {step.done ? <CheckIcon className="size-3.5" /> : index + 1}
                                    </span>
                                    <div className="min-w-0 flex-1">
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
                                    {step.done ? null : (
                                        <span
                                            className={cn(
                                                "flex items-center gap-1 text-xs",
                                                isNext ? "text-primary font-medium" : "text-muted-foreground",
                                            )}
                                        >
                                            {isNext ? t("setup.start") : null}
                                            <ChevronRightIcon className="size-4" />
                                        </span>
                                    )}
                                </>
                            )
                            return (
                                <li key={step.id}>
                                    {step.done ? (
                                        <div className="flex items-center gap-3 px-4 py-2.5">{body}</div>
                                    ) : (
                                        <Link
                                            to={step.to}
                                            className={cn(
                                                "hover:bg-accent/50 flex items-center gap-3 px-4 py-3 transition-colors",
                                                isNext && "bg-primary/5",
                                            )}
                                        >
                                            {body}
                                        </Link>
                                    )}
                                </li>
                            )
                        })}
                    </ol>
                    {next ? null : (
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

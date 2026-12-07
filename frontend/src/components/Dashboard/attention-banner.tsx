// Faixa no topo do painel: avisos quando algo está falhando e, quando nada falha, uma linha calma dizendo que está tudo certo.
import { Link } from "@tanstack/react-router"
import { ArrowUpRightIcon, CircleCheckIcon, TriangleAlertIcon } from "lucide-react"
import { useTranslation } from "react-i18next"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import type { AttentionBannerProps } from "./types"

export function AttentionBanner({ issues, ready }: AttentionBannerProps) {
    const { t } = useTranslation("dashboard")
    if (!ready) return null
    if (issues.length === 0) {
        return (
            <div className="text-muted-foreground flex items-center gap-2 rounded-xl border px-4 py-2.5 text-[13px]">
                <CircleCheckIcon className="size-4 text-emerald-500" />
                {t("attention.allClear")}
            </div>
        )
    }
    return (
        <div className="space-y-2">
            {issues.map((issue) => (
                <Alert key={issue.id} variant="warning" className="rounded-xl px-4 py-3">
                    <TriangleAlertIcon />
                    <AlertTitle>{issue.title}</AlertTitle>
                    <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
                        <span>{issue.detail}</span>
                        <Button
                            size="icon-sm"
                            variant="ghost"
                            className="text-amber-900 no-underline! hover:bg-amber-500/15 hover:text-amber-900! dark:text-amber-200 dark:hover:bg-amber-500/15 dark:hover:text-amber-100!"
                            aria-label={
                                issue.id.startsWith("down-") ? t("attention.viewMonitoring") : t("attention.viewCalls")
                            }
                            title={
                                issue.id.startsWith("down-") ? t("attention.viewMonitoring") : t("attention.viewCalls")
                            }
                            render={<Link to={issue.id.startsWith("down-") ? "/monitoring" : "/cdrs"} />}
                        >
                            <ArrowUpRightIcon />
                        </Button>
                    </AlertDescription>
                </Alert>
            ))}
        </div>
    )
}

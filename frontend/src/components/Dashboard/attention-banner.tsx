// Faixa no topo do painel: avisos quando algo está falhando e, quando nada falha, uma linha calma dizendo que está tudo certo.
import { Link } from "@tanstack/react-router"
import { CircleCheckIcon, TriangleAlertIcon } from "lucide-react"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import type { AttentionBannerProps } from "./types"

export function AttentionBanner({ issues, ready }: AttentionBannerProps) {
    if (!ready) return null
    if (issues.length === 0) {
        return (
            <div className="text-muted-foreground flex items-center gap-2 rounded-xl border px-4 py-2.5 text-[13px]">
                <CircleCheckIcon className="size-4 text-emerald-500" />
                Nenhuma operadora ou chamada com problema agora.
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
                            size="sm"
                            variant="outline"
                            render={<Link to={issue.id.startsWith("down-") ? "/monitoring" : "/cdrs"} />}
                        >
                            {issue.id.startsWith("down-") ? "Ver monitoramento" : "Ver chamadas"}
                        </Button>
                    </AlertDescription>
                </Alert>
            ))}
        </div>
    )
}

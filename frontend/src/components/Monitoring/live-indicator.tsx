// "Atualizado há X" com ponto que pulsa enquanto o worker está checando; âmbar quando a última checagem ficou velha.
import { isStale, sinceShort } from "@/hooks/use-monitoring"
import { cn } from "@/lib/utils"

export function LiveIndicator({ lastCheckAt }: { lastCheckAt: string | null }) {
    const stale = isStale(lastCheckAt)
    return (
        <span className="text-muted-foreground inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs">
            <span className="relative flex size-2">
                {stale ? null : (
                    <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-500/60" />
                )}
                <span
                    className={cn(
                        "relative inline-flex size-2 rounded-full",
                        stale ? "bg-amber-500" : "bg-emerald-500",
                    )}
                />
            </span>
            {lastCheckAt ? `Atualizado ${sinceShort(lastCheckAt)}` : "Sem checagem"}
        </span>
    )
}

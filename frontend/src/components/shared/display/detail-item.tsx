// Par rótulo e valor dos painéis de detalhe (ERP, histórico, Typevox, leitura do atendimento). Valor vazio vira traço.
import type { LucideIcon } from "lucide-react"
import type { ReactNode } from "react"
import { cn } from "@/lib/utils"

type DetailItemProps = {
    label: string
    children?: ReactNode
    // caps: rótulo em caixa alta sobre o valor; stacked: dt/dd empilhados; icon: ícone ao lado; row: grade rótulo e valor;
    // split: rótulo à esquerda e valor à direita
    variant?: "caps" | "stacked" | "icon" | "row" | "split"
    icon?: LucideIcon
    mono?: boolean
    // ocupa as duas colunas da grade (só caps)
    wide?: boolean
    className?: string
}

export function DetailItem({
    label,
    children,
    variant = "stacked",
    icon: Icon,
    mono,
    wide,
    className,
}: DetailItemProps) {
    if (variant === "caps")
        return (
            <div className={wide ? "col-span-2 grid gap-0.5" : "grid gap-0.5"}>
                <span className="text-muted-foreground text-[0.625rem] tracking-wide uppercase">{label}</span>
                <span className="break-words">{children || <span className="text-muted-foreground">-</span>}</span>
            </div>
        )
    if (variant === "icon")
        return (
            <div className="flex min-w-0 items-start gap-2.5">
                <span className="bg-muted text-muted-foreground flex size-7 shrink-0 items-center justify-center rounded-md">
                    {Icon ? <Icon className="size-3.5" /> : null}
                </span>
                <div className="grid min-w-0 gap-0.5">
                    <span className="text-muted-foreground">{label}</span>
                    <span className="font-medium wrap-break-word">{children || "-"}</span>
                </div>
            </div>
        )
    if (variant === "row")
        return (
            <div className="grid grid-cols-[7rem_minmax(0,1fr)] gap-2 px-3 py-2 text-xs">
                <dt className="text-muted-foreground">{label}</dt>
                <dd
                    className={cn(
                        "wrap-break-word",
                        mono && "font-mono tabular-nums",
                        !children && "text-muted-foreground",
                    )}
                >
                    {children || "-"}
                </dd>
            </div>
        )
    if (variant === "split")
        return (
            <div className="flex items-start justify-between gap-4 border-b border-dashed py-2 text-xs last:border-b-0">
                <dt className="text-muted-foreground shrink-0">{label}</dt>
                <dd
                    className={cn(
                        "min-w-0 text-right wrap-break-word",
                        mono && "font-mono tabular-nums",
                        !children && "text-muted-foreground",
                    )}
                >
                    {children || "-"}
                </dd>
            </div>
        )
    return (
        <div className={cn("flex min-w-0 flex-col gap-0.5", className)}>
            <dt className="text-muted-foreground text-xs">{label}</dt>
            <dd className="text-sm break-words">{children ?? <span className="text-muted-foreground">-</span>}</dd>
        </div>
    )
}

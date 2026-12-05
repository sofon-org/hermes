// Cabeçalho padrão de página: título, descrição e ações (botão de novo registro, filtros).
import type { ReactNode } from "react"
import { cn } from "@/lib/utils"

type PageHeaderProps = { title: string; description?: ReactNode; actions?: ReactNode; className?: string }

export function PageHeader({ title, description, actions, className }: PageHeaderProps) {
    return (
        <div className={cn("flex flex-wrap items-start justify-between gap-3 pb-5", className)}>
            <div className="min-w-0">
                <h1 className="text-xl font-semibold tracking-tight">{title}</h1>
                {description ? <p className="text-muted-foreground mt-0.5 text-[13px]">{description}</p> : null}
            </div>
            {actions ? <div className="flex items-center gap-2">{actions}</div> : null}
        </div>
    )
}

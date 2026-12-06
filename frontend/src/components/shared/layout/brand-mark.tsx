// Marca do Hermes (cabeça alada sobre o sol em listras): versão com contorno no tema claro, sem contorno no escuro.
import { cn } from "@/lib/utils"

export function BrandMark({ className }: { className?: string }) {
    return (
        <span className={cn("grid size-7 shrink-0 place-items-center", className)}>
            <img src="/logo-mark-light.png" alt="" className="size-full object-contain dark:hidden" />
            <img src="/logo-mark-dark.png" alt="" className="hidden size-full object-contain dark:block" />
        </span>
    )
}

// Esqueleto do conteúdo de uma tela (cabeçalho, filtros e tabela). Usado dentro do layout, que já mostra menu e topo.
import { Skeleton } from "@/components/ui/skeleton"

const ROWS = 8

export function PageSkeleton() {
    return (
        <div role="status" aria-busy="true" aria-live="polite">
            <div className="space-y-2 pb-5">
                <Skeleton className="h-6 w-48" />
                <Skeleton className="h-4 w-72 max-w-full" />
            </div>
            <div className="mb-4 flex flex-wrap gap-2">
                <Skeleton className="h-9 w-64 rounded-xl" />
                <Skeleton className="h-9 w-40 rounded-xl" />
                <Skeleton className="h-9 w-40 rounded-xl" />
            </div>
            <div className="divide-y rounded-xl border">
                {Array.from({ length: ROWS }, (_, row) => (
                    // biome-ignore lint/suspicious/noArrayIndexKey: lista estática de placeholders
                    <div key={row} className="flex items-center gap-6 px-4 py-3.5">
                        <Skeleton className="h-4 w-28" />
                        <Skeleton className="h-4 w-20" />
                        <Skeleton className="hidden h-4 w-32 sm:block" />
                        <Skeleton className="hidden h-4 w-24 md:block" />
                        <Skeleton className="ml-auto h-4 w-16" />
                    </div>
                ))}
            </div>
        </div>
    )
}

// Moldura do formulário de login e setup. No desktop o formulário fica solto ao lado do `LoginShowcase`; abaixo de 1024px
// (sem showcase) vira um cartão de vidro sobre o fundo sunset, montado só nessa faixa para não rodar o shader à toa.
import { useSyncExternalStore } from "react"
import { SunsetBackdrop } from "@/components/shared/effects/sunset-backdrop"

const QUERY = "(max-width: 1023px)"

function subscribe(onChange: () => void) {
    const mql = window.matchMedia(QUERY)
    mql.addEventListener("change", onChange)
    return () => mql.removeEventListener("change", onChange)
}

const useCompact = () =>
    useSyncExternalStore(
        subscribe,
        () => window.matchMedia(QUERY).matches,
        () => false,
    )

export function AuthShell({ children }: { children: React.ReactNode }) {
    const compact = useCompact()
    return (
        <main className="bg-muted relative isolate flex items-center justify-center overflow-hidden rounded-3xl border p-4 sm:p-8 lg:rounded-none lg:border-0 lg:bg-transparent">
            {compact && <SunsetBackdrop />}
            <div className="bg-background/80 w-full max-w-md rounded-2xl border p-6 shadow-sm backdrop-blur-md sm:p-8 lg:contents">
                {children}
            </div>
        </main>
    )
}

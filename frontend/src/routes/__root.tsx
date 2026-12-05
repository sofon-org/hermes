// Raiz das rotas: Toaster global, tela de 404 e tela de erro (ex: API fora ao abrir o app, sem derrubar a sessão). Os providers (Query, Tema) ficam no main.tsx.
import type { QueryClient } from "@tanstack/react-query"
import { createRootRouteWithContext, Link, Outlet, useRouter } from "@tanstack/react-router"
import { useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Toaster } from "@/components/ui/sonner"

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
    component: () => (
        <>
            <Outlet />
            <Toaster richColors closeButton position="top-right" />
        </>
    ),
    errorComponent: RootError,
    notFoundComponent: () => (
        <div className="flex min-h-svh flex-col items-center justify-center gap-3 text-center">
            <p className="text-sm font-medium">Página não encontrada</p>
            <Button render={<Link to="/" />}>Voltar ao início</Button>
        </div>
    ),
})

const RETRY_MS = 3000

function RootError() {
    const router = useRouter()
    // API reiniciando ou fora do ar: tenta de novo sozinho até voltar, sem exigir o clique
    useEffect(() => {
        const timer = setInterval(() => void router.invalidate(), RETRY_MS)
        return () => clearInterval(timer)
    }, [router])
    return (
        <div className="flex min-h-svh flex-col items-center justify-center gap-3 text-center">
            <p className="text-sm font-medium">Não foi possível falar com o servidor</p>
            <p className="text-muted-foreground text-xs">Sua sessão continua ativa. Tentando reconectar sozinho.</p>
            <Button onClick={() => void router.invalidate()}>Tentar de novo</Button>
        </div>
    )
}

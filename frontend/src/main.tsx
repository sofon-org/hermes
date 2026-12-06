// Entrada do app: providers (tema, Query), router com o QueryClient no contexto e saída para o login quando a sessão acaba.
import { createRouter, RouterProvider } from "@tanstack/react-router"
import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import "@/index.css"
import "@/lib/i18n"
import { PageSkeleton } from "@/components/shared/feedback/page-skeleton"
import { LanguageBoundary } from "@/components/shared/providers/language-boundary"
import { QueryProvider, queryClient } from "@/components/shared/providers/query-provider"
import { ThemeProvider } from "@/components/shared/providers/theme-provider"
import { TooltipProvider } from "@/components/ui/tooltip"
import { setSessionExpiredHandler } from "@/lib/api"
import { routeTree } from "./routeTree.gen"

const router = createRouter({
    routeTree,
    context: { queryClient },
    defaultPreload: "intent",
    defaultPendingComponent: PageSkeleton,
    // espera de 300 ms antes de mostrar (evita piscar em navegação rápida) e fica no mínimo 600 ms (não some de repente)
    defaultPendingMs: 300,
    defaultPendingMinMs: 600,
})

declare module "@tanstack/react-router" {
    interface Register {
        router: typeof router
    }
}

setSessionExpiredHandler(() => {
    // já no login não há o que fazer: navegar de novo reexecutaria o beforeLoad e giraria em loop
    if (router.state.location.pathname === "/login") return
    queryClient.clear()
    void router.navigate({ to: "/login" })
})

const root = document.getElementById("root")
if (!root) throw new Error("#root não encontrado")

createRoot(root).render(
    <StrictMode>
        <LanguageBoundary>
            <ThemeProvider defaultTheme="dark">
                <QueryProvider>
                    <TooltipProvider>
                        <RouterProvider router={router} />
                    </TooltipProvider>
                </QueryProvider>
            </ThemeProvider>
        </LanguageBoundary>
    </StrictMode>,
)

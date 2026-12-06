// Layout das rotas protegidas: guard por GET /auth/me (sem sessão vai para /login), menu lateral e barra do topo.
// Equipe interna (super_admin) usa as telas de infraestrutura; admin e user da empresa ficam só em /portal.
// A API é quem garante o isolamento: o redirect só evita telas que responderiam 403.
import { createFileRoute, Outlet, redirect, useLocation } from "@tanstack/react-router"
import { useEffect, useRef, useState } from "react"
import { AppShellSkeleton } from "@/components/shared/feedback/app-shell-skeleton"
import { AppSidebar } from "@/components/shared/layout/app-sidebar"
import { AppTopbar } from "@/components/shared/layout/app-topbar"
import { CommandPalette } from "@/components/shared/layout/command-palette"
import { PageTransition } from "@/components/shared/layout/page-transition"
import { SetupNextBar } from "@/components/shared/layout/setup-next-bar"
import { ScrollArea } from "@/components/ui/scroll-area"
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar"
import { loadSession, useAuth } from "@/hooks/use-auth"

export const Route = createFileRoute("/_app")({
    beforeLoad: async ({ context, location }) => {
        const user = await loadSession(context.queryClient)
        if (!user) throw redirect({ to: "/login" })
        const inPortal = location.pathname === "/portal" || location.pathname.startsWith("/portal/")
        if (user.role === "super_admin" && inPortal) throw redirect({ to: "/" })
        if (user.role !== "super_admin" && !inPortal) throw redirect({ to: "/portal" })
    },
    // sessão carregando: mostra o layout inteiro em esqueleto em vez de tela vazia
    pendingComponent: AppShellSkeleton,
    pendingMs: 0,
    component: AppLayout,
})

function AppLayout() {
    const { isSuperAdmin } = useAuth()
    const [searching, setSearching] = useState(false)
    const viewportRef = useRef<HTMLDivElement>(null)
    const { pathname } = useLocation()

    // tela nova começa no topo (o window não rola mais, então o reset do router não vale aqui)
    // biome-ignore lint/correctness/useExhaustiveDependencies: `pathname` só dispara o reset, não é lido dentro
    useEffect(() => {
        viewportRef.current?.scrollTo({ top: 0 })
    }, [pathname])

    // Cmd+K (ou Ctrl+K) abre a paleta de comandos em qualquer tela
    useEffect(() => {
        const onKey = (event: KeyboardEvent) => {
            if (isSuperAdmin && event.key.toLowerCase() === "k" && (event.metaKey || event.ctrlKey)) {
                event.preventDefault()
                setSearching((open) => !open)
            }
        }
        window.addEventListener("keydown", onKey)
        return () => window.removeEventListener("keydown", onKey)
    }, [isSuperAdmin])

    return (
        <SidebarProvider>
            <AppSidebar />
            {/* cartão de altura fixa: o topo fica parado e só o conteúdo rola, num ScrollArea (barra fina igual em Windows e Mac, sem a barra nativa grossa cortando o cabeçalho); min-w-0: texto sem quebra (nome longo, número) não alarga a área nem cria rolagem lateral */}
            <SidebarInset className="h-svh min-w-0 overflow-hidden md:h-[calc(100svh-1rem)]">
                <AppTopbar onOpenSearch={isSuperAdmin ? () => setSearching(true) : undefined} />
                {isSuperAdmin && pathname !== "/" ? <SetupNextBar /> : null}
                <ScrollArea className="min-h-0 flex-1" viewportRef={viewportRef}>
                    <div className="mx-auto w-full max-w-[1280px] p-4 md:p-6">
                        <PageTransition>
                            <Outlet />
                        </PageTransition>
                    </div>
                </ScrollArea>
                {isSuperAdmin ? <CommandPalette open={searching} onOpenChange={setSearching} /> : null}
            </SidebarInset>
        </SidebarProvider>
    )
}

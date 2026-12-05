// Layout das rotas protegidas: guard por GET /auth/me (sem sessão vai para /login), menu lateral e barra do topo.
// Equipe interna (super_admin) usa as telas de infraestrutura; admin e user da empresa ficam só em /portal.
// A API é quem garante o isolamento: o redirect só evita telas que responderiam 403.
import { createFileRoute, Outlet, redirect } from "@tanstack/react-router"
import { useEffect, useState } from "react"
import { AppSidebar } from "@/components/shared/layout/app-sidebar"
import { AppTopbar } from "@/components/shared/layout/app-topbar"
import { CommandPalette } from "@/components/shared/layout/command-palette"
import { PageTransition } from "@/components/shared/layout/page-transition"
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
    component: AppLayout,
})

function AppLayout() {
    const { isSuperAdmin } = useAuth()
    const [searching, setSearching] = useState(false)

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
            {/* min-w-0: texto sem quebra (nome longo, número) não alarga a área nem cria rolagem lateral */}
            <SidebarInset className="min-w-0">
                <AppTopbar onOpenSearch={isSuperAdmin ? () => setSearching(true) : undefined} />
                <div className="mx-auto w-full max-w-[1280px] flex-1 p-4 md:p-6">
                    <PageTransition>
                        <Outlet />
                    </PageTransition>
                </div>
                {isSuperAdmin ? <CommandPalette open={searching} onOpenChange={setSearching} /> : null}
            </SidebarInset>
        </SidebarProvider>
    )
}

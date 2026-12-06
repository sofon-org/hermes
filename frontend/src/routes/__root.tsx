// Raiz das rotas: Toaster global, tela de 404 e tela de erro (ex: API fora ao abrir o app, sem derrubar a sessão). Os providers (Query, Tema) ficam no main.tsx.
import type { QueryClient } from "@tanstack/react-query"
import { createRootRouteWithContext, Link, Outlet, useLocation, useRouter } from "@tanstack/react-router"
import { useEffect } from "react"
import { useTranslation } from "react-i18next"
import { SunsetBackdrop } from "@/components/shared/effects/sunset-backdrop"
import { BrandMark } from "@/components/shared/layout/brand-mark"
import { LanguageSwitcher } from "@/components/shared/layout/language-switcher"
import { ThemeToggle } from "@/components/shared/layout/theme-toggle"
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
    notFoundComponent: NotFound,
})

function NotFound() {
    const { t } = useTranslation()
    const router = useRouter()
    const { pathname } = useLocation()
    return (
        <div className="min-h-svh p-3">
            <div className="bg-muted relative isolate flex min-h-[calc(100svh-1.5rem)] flex-col overflow-hidden rounded-3xl border">
                <SunsetBackdrop pattern="dunes" />
                <header className="flex items-center justify-between p-5 sm:p-6">
                    <span className="flex items-center gap-2 text-sm font-medium">
                        <BrandMark />
                        Hermes
                    </span>
                    <div className="flex items-center gap-1">
                        <LanguageSwitcher />
                        <ThemeToggle />
                    </div>
                </header>
                <main className="flex flex-1 flex-col items-center px-6 pt-[6vh] text-center">
                    <p className="text-7xl font-semibold tracking-tight sm:text-8xl">404</p>
                    <h1 className="mt-3 text-xl font-semibold tracking-tight">{t("root.notFound")}</h1>
                    <p className="text-muted-foreground mt-2 max-w-sm text-sm">{t("root.notFoundHint")}</p>
                    <code className="bg-background/70 mt-3 max-w-full truncate rounded-lg border px-2.5 py-1 font-mono text-xs backdrop-blur-sm">
                        {pathname}
                    </code>
                    <div className="mt-6 flex items-center gap-2">
                        <Button render={<Link to="/" />}>{t("root.backHome")}</Button>
                        <Button
                            variant="outline"
                            className="bg-background/70 backdrop-blur-sm"
                            onClick={() => router.history.back()}
                        >
                            {t("root.goBack")}
                        </Button>
                    </div>
                </main>
            </div>
        </div>
    )
}

const RETRY_MS = 3000

function RootError() {
    const { t } = useTranslation()
    const router = useRouter()
    // API reiniciando ou fora do ar: tenta de novo sozinho até voltar, sem exigir o clique
    useEffect(() => {
        const timer = setInterval(() => void router.invalidate(), RETRY_MS)
        return () => clearInterval(timer)
    }, [router])
    return (
        <div className="flex min-h-svh flex-col items-center justify-center gap-3 text-center">
            <p className="text-sm font-medium">{t("root.serverDown")}</p>
            <p className="text-muted-foreground text-xs">{t("root.serverDownHint")}</p>
            <Button onClick={() => void router.invalidate()}>{t("root.retry")}</Button>
        </div>
    )
}

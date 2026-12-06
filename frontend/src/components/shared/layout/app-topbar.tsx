// Barra superior: abre/fecha o menu, breadcrumb da tela atual e atalhos (busca Cmd+K e tema).
import { Link, useLocation } from "@tanstack/react-router"
import { ChevronRightIcon, SearchIcon } from "lucide-react"
import { useTranslation } from "react-i18next"
import { LanguageSwitcher } from "@/components/shared/layout/language-switcher"
import { ThemeToggle } from "@/components/shared/layout/theme-toggle"
import { Button } from "@/components/ui/button"
import { SidebarTrigger } from "@/components/ui/sidebar"
import { useAuth } from "@/hooks/use-auth"
import { isNavActive, navGroups, portalNavGroups } from "@/lib/nav"

// Sem `onOpenSearch` (portal da empresa) o botão de busca some: a paleta lista tenants e troncos, que a empresa não vê.
type AppTopbarProps = { onOpenSearch?: () => void }

export function AppTopbar({ onOpenSearch }: AppTopbarProps) {
    const { t } = useTranslation("nav")
    const { pathname } = useLocation()
    const { isSuperAdmin, isTenantAdmin } = useAuth()
    const current = (isSuperAdmin ? navGroups : portalNavGroups(isTenantAdmin))
        .flatMap((group) => group.items.map((item) => ({ ...item, group: group.label })))
        .find((item) => isNavActive(pathname, item.to))
    const isDetail = current ? pathname !== current.to : false

    return (
        <header className="bg-background z-10 flex h-11 shrink-0 items-center gap-2 border-b px-3 md:rounded-t-xl">
            <SidebarTrigger />
            <nav
                aria-label={t("breadcrumb.label")}
                className="text-muted-foreground flex min-w-0 items-center gap-1 text-[13px]"
            >
                {current ? (
                    <>
                        {/* tela de topo: só o grupo (o título já está no cabeçalho da página); detalhe: caminho completo */}
                        <span className={isDetail ? "hidden sm:inline" : "text-foreground font-medium"}>
                            {t(current.group)}
                        </span>
                        {isDetail ? (
                            <>
                                <ChevronRightIcon className="hidden size-3.5 sm:block" />
                                <Link to={current.to} className="hover:text-foreground truncate">
                                    {t(current.label)}
                                </Link>
                                <ChevronRightIcon className="size-3.5" />
                                <span className="text-foreground">
                                    {pathname.endsWith("/new") ? t("breadcrumb.new") : t("breadcrumb.detail")}
                                </span>
                            </>
                        ) : null}
                    </>
                ) : null}
            </nav>
            <div className="ml-auto flex items-center gap-1.5">
                {onOpenSearch ? (
                    <Button
                        variant="outline"
                        size="sm"
                        className="text-muted-foreground h-7 gap-2 rounded-lg px-2.5 font-normal"
                        onClick={onOpenSearch}
                        aria-label={t("topbar.searchAria")}
                    >
                        <SearchIcon />
                        <span className="hidden sm:inline">{t("topbar.search")}</span>
                        <kbd className="bg-muted hidden rounded-md px-1.5 font-sans text-[11px] sm:inline">⌘K</kbd>
                    </Button>
                ) : null}
                <LanguageSwitcher />
                <ThemeToggle />
            </div>
        </header>
    )
}

// Menu lateral do painel: grupos de navegação, usuário logado e sair.

import { Link, useLocation, useNavigate } from "@tanstack/react-router"
import { LogOutIcon } from "lucide-react"
import { useTranslation } from "react-i18next"
import { BrandMark } from "@/components/shared/layout/brand-mark"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import {
    Sidebar,
    SidebarContent,
    SidebarFooter,
    SidebarGroup,
    SidebarGroupContent,
    SidebarGroupLabel,
    SidebarHeader,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
} from "@/components/ui/sidebar"
import { useAuth } from "@/hooks/use-auth"
import { useSystemVersion } from "@/hooks/use-system-version"
import { isNavActive, navGroups, portalNavGroups } from "@/lib/nav"

const initials = (name: string) =>
    name
        .split(" ")
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0]?.toUpperCase())
        .join("")

export function AppSidebar() {
    const { t } = useTranslation("nav")
    const { user, logout, isSuperAdmin, isTenantAdmin } = useAuth()
    const version = useSystemVersion(isSuperAdmin)
    const groups = isSuperAdmin ? navGroups : portalNavGroups(isTenantAdmin)
    const { pathname } = useLocation()
    const navigate = useNavigate()

    const handleLogout = async () => {
        await logout()
        await navigate({ to: "/login" })
    }

    return (
        <Sidebar collapsible="icon" variant="inset">
            <SidebarHeader>
                <Link
                    to={isSuperAdmin ? "/" : "/portal"}
                    className="hover:bg-sidebar-accent flex items-center gap-2.5 rounded-lg px-1.5 py-1 transition-colors"
                >
                    <BrandMark />
                    <div className="min-w-0 leading-tight group-data-[collapsible=icon]:hidden">
                        <p className="truncate text-[13px] font-semibold">Hermes</p>
                        <p className="text-muted-foreground truncate text-[11px]">{t("sidebar.tagline")}</p>
                    </div>
                </Link>
            </SidebarHeader>
            <SidebarContent>
                {groups.map((group) => (
                    <SidebarGroup key={group.label}>
                        <SidebarGroupLabel>{t(group.label)}</SidebarGroupLabel>
                        <SidebarGroupContent>
                            <SidebarMenu>
                                {group.items.map((item) => (
                                    <SidebarMenuItem key={item.to}>
                                        <SidebarMenuButton
                                            tooltip={`${t(item.label)}: ${t(item.hint)}`}
                                            isActive={isNavActive(pathname, item.to)}
                                            render={<Link to={item.to} />}
                                        >
                                            <item.icon />
                                            <span>{t(item.label)}</span>
                                        </SidebarMenuButton>
                                    </SidebarMenuItem>
                                ))}
                            </SidebarMenu>
                        </SidebarGroupContent>
                    </SidebarGroup>
                ))}
            </SidebarContent>
            <SidebarFooter>
                {version ? (
                    <p
                        className="text-muted-foreground px-2 text-[11px] group-data-[collapsible=icon]:hidden"
                        title={version.updateAvailable ? t("sidebar.updateHint") : undefined}
                    >
                        {version.updateAvailable && version.latest ? (
                            <span className="text-primary font-medium">
                                {t("sidebar.update", { version: version.latest })}
                            </span>
                        ) : (
                            t("sidebar.version", { version: version.current })
                        )}
                    </p>
                ) : null}
                <div className="flex items-center gap-2 rounded-xl p-1">
                    <Avatar size="sm">
                        <AvatarFallback>{initials(user?.name ?? "?")}</AvatarFallback>
                    </Avatar>
                    <div className="min-w-0 flex-1 group-data-[collapsible=icon]:hidden">
                        <p className="truncate text-xs font-medium">{user?.name}</p>
                        <p className="text-muted-foreground truncate text-[11px]">{user?.email}</p>
                    </div>
                    <Button
                        variant="ghost"
                        size="icon"
                        aria-label={t("sidebar.logout")}
                        className="hover:bg-destructive/10 hover:text-destructive group-data-[collapsible=icon]:hidden"
                        onClick={handleLogout}
                    >
                        <LogOutIcon />
                    </Button>
                </div>
            </SidebarFooter>
        </Sidebar>
    )
}

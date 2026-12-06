// Esqueleto do layout inteiro (menu, topo e conteúdo) enquanto a sessão carrega. O papel do usuário ainda não é conhecido,
// então os itens do menu são placeholders; marca e estrutura já ficam no lugar certo, sem salto quando o layout real entra.
import { useTranslation } from "react-i18next"
import { PageSkeleton } from "@/components/shared/feedback/page-skeleton"
import { BrandMark } from "@/components/shared/layout/brand-mark"
import {
    Sidebar,
    SidebarContent,
    SidebarGroup,
    SidebarHeader,
    SidebarInset,
    SidebarMenu,
    SidebarMenuItem,
    SidebarMenuSkeleton,
    SidebarProvider,
} from "@/components/ui/sidebar"
import { Skeleton } from "@/components/ui/skeleton"

const GROUPS = [3, 4, 6, 1]

export function AppShellSkeleton() {
    const { t } = useTranslation("nav")
    return (
        <SidebarProvider>
            <Sidebar collapsible="icon" variant="inset">
                <SidebarHeader>
                    <div className="flex items-center gap-2.5 px-1.5 py-1">
                        <BrandMark />
                        <div className="min-w-0 leading-tight group-data-[collapsible=icon]:hidden">
                            <p className="truncate text-[13px] font-semibold">Hermes</p>
                            <p className="text-muted-foreground truncate text-[11px]">{t("sidebar.tagline")}</p>
                        </div>
                    </div>
                </SidebarHeader>
                <SidebarContent>
                    {GROUPS.map((items, group) => (
                        // biome-ignore lint/suspicious/noArrayIndexKey: lista estática de placeholders
                        <SidebarGroup key={group}>
                            <Skeleton className="mb-2 ml-2 h-3 w-16" />
                            <SidebarMenu>
                                {Array.from({ length: items }, (_, item) => (
                                    // biome-ignore lint/suspicious/noArrayIndexKey: lista estática de placeholders
                                    <SidebarMenuItem key={item}>
                                        <SidebarMenuSkeleton showIcon />
                                    </SidebarMenuItem>
                                ))}
                            </SidebarMenu>
                        </SidebarGroup>
                    ))}
                </SidebarContent>
            </Sidebar>
            <SidebarInset className="h-svh min-w-0 overflow-y-auto md:h-[calc(100svh-1rem)]">
                <header className="bg-background flex h-11 shrink-0 items-center gap-2 border-b px-3 md:rounded-t-xl">
                    <Skeleton className="size-7 rounded-lg" />
                    <Skeleton className="h-4 w-20" />
                    <div className="ml-auto flex items-center gap-1.5">
                        <Skeleton className="h-7 w-28 rounded-lg" />
                        <Skeleton className="size-7 rounded-lg" />
                        <Skeleton className="size-7 rounded-lg" />
                    </div>
                </header>
                <div className="mx-auto w-full max-w-[1280px] flex-1 p-4 md:p-6">
                    <PageSkeleton />
                </div>
            </SidebarInset>
        </SidebarProvider>
    )
}

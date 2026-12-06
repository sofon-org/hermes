// Paleta de comandos (Cmd+K ou Ctrl+K): ir para uma tela, abrir um tenant, alternar o tema e sair.
import { useNavigate } from "@tanstack/react-router"
import { LogOutIcon, MoonIcon, PlusIcon, SunIcon } from "lucide-react"
import { useTranslation } from "react-i18next"
import { useTheme } from "@/components/shared/providers/theme-provider"
import {
    Command,
    CommandDialog,
    CommandEmpty,
    CommandGroup,
    CommandInput,
    CommandItem,
    CommandList,
    CommandSeparator,
} from "@/components/ui/command"
import { useAuth } from "@/hooks/use-auth"
import { useTenantOptions } from "@/hooks/use-tenants"
import { navGroups } from "@/lib/nav"

type CommandPaletteProps = { open: boolean; onOpenChange: (open: boolean) => void }

export function CommandPalette({ open, onOpenChange }: CommandPaletteProps) {
    const { t } = useTranslation("nav")
    const navigate = useNavigate()
    const { logout } = useAuth()
    const { theme, setTheme } = useTheme()
    // só busca os tenants quando a paleta abre
    const tenants = useTenantOptions(open)

    const run = (action: () => void | Promise<void>) => {
        onOpenChange(false)
        void action()
    }

    return (
        <CommandDialog
            open={open}
            onOpenChange={onOpenChange}
            title={t("palette.title")}
            description={t("palette.description")}
        >
            <Command>
                <CommandInput placeholder={t("palette.placeholder")} />
                <CommandList>
                    <CommandEmpty>{t("palette.empty")}</CommandEmpty>
                    {navGroups.map((group) => (
                        <CommandGroup key={group.label} heading={t(group.label)}>
                            {group.items.map((item) => (
                                <CommandItem
                                    key={item.to}
                                    value={t(item.label)}
                                    onSelect={() => run(() => navigate({ to: item.to }))}
                                >
                                    <item.icon />
                                    {t(item.label)}
                                    <span className="text-muted-foreground text-xs">{t(item.hint)}</span>
                                </CommandItem>
                            ))}
                        </CommandGroup>
                    ))}
                    {tenants.tenants.length > 0 ? (
                        <CommandGroup heading={t("palette.tenants")}>
                            {tenants.tenants.map((tenant) => (
                                <CommandItem
                                    key={tenant.id}
                                    value={`tenant ${tenant.name} ${tenant.sipDomain}`}
                                    onSelect={() =>
                                        run(() =>
                                            navigate({ to: "/tenants/$tenantId", params: { tenantId: tenant.id } }),
                                        )
                                    }
                                >
                                    {tenant.name}
                                    <span className="text-muted-foreground ml-auto font-mono text-xs">
                                        {tenant.sipDomain}
                                    </span>
                                </CommandItem>
                            ))}
                        </CommandGroup>
                    ) : null}
                    <CommandSeparator />
                    <CommandGroup heading={t("palette.create")}>
                        <CommandItem
                            value={t("palette.newTrunkSearch")}
                            onSelect={() => run(() => navigate({ to: "/trunks", search: { new: true } }))}
                        >
                            <PlusIcon />
                            {t("palette.newTrunk")}
                        </CommandItem>
                        <CommandItem
                            value={t("palette.newCompanySearch")}
                            onSelect={() => run(() => navigate({ to: "/tenants/new" }))}
                        >
                            <PlusIcon />
                            {t("palette.newCompany")}
                        </CommandItem>
                        <CommandItem
                            value={t("palette.newDidSearch")}
                            onSelect={() => run(() => navigate({ to: "/dids", search: { new: true } }))}
                        >
                            <PlusIcon />
                            {t("palette.newDid")}
                        </CommandItem>
                    </CommandGroup>
                    <CommandGroup heading={t("palette.actions")}>
                        <CommandItem
                            value={t("palette.toggleThemeSearch")}
                            onSelect={() => run(() => setTheme(theme === "dark" ? "light" : "dark"))}
                        >
                            {theme === "dark" ? <SunIcon /> : <MoonIcon />}
                            {t("palette.toggleTheme")}
                        </CommandItem>
                        <CommandItem
                            value={t("palette.logoutSearch")}
                            onSelect={() =>
                                run(async () => {
                                    await logout()
                                    await navigate({ to: "/login" })
                                })
                            }
                        >
                            <LogOutIcon />
                            {t("sidebar.logout")}
                        </CommandItem>
                    </CommandGroup>
                </CommandList>
            </Command>
        </CommandDialog>
    )
}

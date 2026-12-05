// Paleta de comandos (Cmd+K ou Ctrl+K): ir para uma tela, abrir um tenant, alternar o tema e sair.
import { useNavigate } from "@tanstack/react-router"
import { LogOutIcon, MoonIcon, PlusIcon, SunIcon } from "lucide-react"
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
            title="Buscar"
            description="Ir para uma tela, tenant ou ação"
        >
            <Command>
                <CommandInput placeholder="Ir para uma tela, abrir um tenant..." />
                <CommandList>
                    <CommandEmpty>Nada encontrado.</CommandEmpty>
                    {navGroups.map((group) => (
                        <CommandGroup key={group.label} heading={group.label}>
                            {group.items.map((item) => (
                                <CommandItem
                                    key={item.to}
                                    value={item.label}
                                    onSelect={() => run(() => navigate({ to: item.to }))}
                                >
                                    <item.icon />
                                    {item.label}
                                    <span className="text-muted-foreground text-xs">{item.hint}</span>
                                </CommandItem>
                            ))}
                        </CommandGroup>
                    ))}
                    {tenants.tenants.length > 0 ? (
                        <CommandGroup heading="Tenants">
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
                    <CommandGroup heading="Criar">
                        <CommandItem
                            value="novo tronco operadora"
                            onSelect={() => run(() => navigate({ to: "/trunks", search: { new: true } }))}
                        >
                            <PlusIcon />
                            Novo tronco
                        </CommandItem>
                        <CommandItem
                            value="nova empresa tenant cliente ramal did"
                            onSelect={() => run(() => navigate({ to: "/tenants/new" }))}
                        >
                            <PlusIcon />
                            Nova empresa (guiado: empresa, ramal e número)
                        </CommandItem>
                        <CommandItem
                            value="novo did numero estoque"
                            onSelect={() => run(() => navigate({ to: "/dids", search: { new: true } }))}
                        >
                            <PlusIcon />
                            Novo DID (em estoque ou atribuído)
                        </CommandItem>
                    </CommandGroup>
                    <CommandGroup heading="Ações">
                        <CommandItem
                            value="alternar tema claro escuro"
                            onSelect={() => run(() => setTheme(theme === "dark" ? "light" : "dark"))}
                        >
                            {theme === "dark" ? <SunIcon /> : <MoonIcon />}
                            Alternar tema
                        </CommandItem>
                        <CommandItem
                            value="sair"
                            onSelect={() =>
                                run(async () => {
                                    await logout()
                                    await navigate({ to: "/login" })
                                })
                            }
                        >
                            <LogOutIcon />
                            Sair
                        </CommandItem>
                    </CommandGroup>
                </CommandList>
            </Command>
        </CommandDialog>
    )
}

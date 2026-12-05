// Itens do menu lateral por grupo. `navGroups` é da equipe (super_admin); `portalNavGroups` é da empresa cliente (admin e user).
import {
    ActivityIcon,
    BanIcon,
    Building2Icon,
    CoinsIcon,
    DatabaseBackupIcon,
    HistoryIcon,
    LayersIcon,
    LayoutDashboardIcon,
    type LucideIcon,
    NetworkIcon,
    PhoneIncomingIcon,
    RouteIcon,
    UserRoundIcon,
    UsersIcon,
} from "lucide-react"

// hint: o que a tela é, em poucas palavras (tooltip do menu e paleta de comandos)
export type NavItem = { to: string; label: string; hint: string; icon: LucideIcon }
export type NavGroup = { label: string; items: NavItem[] }

export const navGroups: NavGroup[] = [
    {
        label: "Geral",
        items: [
            { to: "/", label: "Painel", hint: "o que está acontecendo agora", icon: LayoutDashboardIcon },
            { to: "/cdrs", label: "Chamadas (CDR)", hint: "histórico e motivo de falha", icon: HistoryIcon },
            {
                to: "/monitoring",
                label: "Monitoramento",
                hint: "troncos e ramais no ar ou caídos",
                icon: ActivityIcon,
            },
        ],
    },
    {
        label: "Clientes",
        items: [
            { to: "/tenants", label: "Tenants", hint: "empresas clientes", icon: Building2Icon },
            { to: "/sip-accounts", label: "Contas SIP", hint: "ramais de cada empresa", icon: UserRoundIcon },
            { to: "/users", label: "Usuários", hint: "quem acessa o painel de cada empresa", icon: UsersIcon },
            { to: "/dids", label: "DIDs", hint: "números de entrada", icon: PhoneIncomingIcon },
        ],
    },
    {
        label: "Roteamento",
        items: [
            { to: "/trunks", label: "Troncos", hint: "operadoras", icon: NetworkIcon },
            {
                to: "/trunk-groups",
                label: "Grupos de tronco",
                hint: "ordem de tentativa das operadoras",
                icon: LayersIcon,
            },
            { to: "/rates", label: "Tarifas", hint: "custo por minuto de cada operadora", icon: CoinsIcon },
            { to: "/route-plans", label: "Planos de rota", hint: "prefixo de destino para grupo", icon: RouteIcon },
            {
                to: "/blocked-destinations",
                label: "Destinos bloqueados",
                hint: "prefixos que ninguém pode discar",
                icon: BanIcon,
            },
        ],
    },
    {
        label: "Sistema",
        items: [
            {
                to: "/system",
                label: "Backup",
                hint: "exportar e importar o sistema",
                icon: DatabaseBackupIcon,
            },
        ],
    },
]

// Portal da empresa: contas SIP, DIDs e chamadas dos itens que o usuário pode ver; só o admin gerencia usuários.
export const portalNavGroups = (isTenantAdmin: boolean): NavGroup[] => [
    {
        label: "Minha empresa",
        items: [
            { to: "/portal", label: "Contas SIP", hint: "ramais e status", icon: UserRoundIcon },
            { to: "/portal/dids", label: "DIDs", hint: "números de entrada", icon: PhoneIncomingIcon },
            { to: "/portal/cdrs", label: "Chamadas", hint: "histórico de chamadas", icon: HistoryIcon },
            ...(isTenantAdmin
                ? [{ to: "/portal/users", label: "Usuários", hint: "quem acessa o painel", icon: UsersIcon }]
                : []),
        ],
    },
]

// "/" só vale na raiz; as demais valem também nas sub-rotas (/tenants/123).
export const isNavActive = (pathname: string, to: string) =>
    to === "/" || to === "/portal" ? pathname === to : pathname === to || pathname.startsWith(`${to}/`)

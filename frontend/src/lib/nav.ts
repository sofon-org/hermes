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

// label, hint e o label do grupo são chaves do namespace `nav`: quem renderiza traduz (o idioma muda em runtime).
// hint: o que a tela é, em poucas palavras (tooltip do menu e paleta de comandos)
export type NavItem = { to: string; label: string; hint: string; icon: LucideIcon }
export type NavGroup = { label: string; items: NavItem[] }

export const navGroups: NavGroup[] = [
    {
        label: "groups.general",
        items: [
            { to: "/", label: "items.dashboard.label", hint: "items.dashboard.hint", icon: LayoutDashboardIcon },
            { to: "/cdrs", label: "items.cdrs.label", hint: "items.cdrs.hint", icon: HistoryIcon },
            {
                to: "/monitoring",
                label: "items.monitoring.label",
                hint: "items.monitoring.hint",
                icon: ActivityIcon,
            },
        ],
    },
    {
        label: "groups.clients",
        items: [
            { to: "/tenants", label: "items.tenants.label", hint: "items.tenants.hint", icon: Building2Icon },
            {
                to: "/sip-accounts",
                label: "items.sipAccounts.label",
                hint: "items.sipAccounts.hint",
                icon: UserRoundIcon,
            },
            { to: "/users", label: "items.users.label", hint: "items.users.hint", icon: UsersIcon },
            { to: "/dids", label: "items.dids.label", hint: "items.dids.hint", icon: PhoneIncomingIcon },
        ],
    },
    {
        label: "groups.routing",
        items: [
            { to: "/trunks", label: "items.trunks.label", hint: "items.trunks.hint", icon: NetworkIcon },
            {
                to: "/trunk-groups",
                label: "items.trunkGroups.label",
                hint: "items.trunkGroups.hint",
                icon: LayersIcon,
            },
            { to: "/rates", label: "items.rates.label", hint: "items.rates.hint", icon: CoinsIcon },
            { to: "/route-plans", label: "items.routePlans.label", hint: "items.routePlans.hint", icon: RouteIcon },
            {
                to: "/blocked-destinations",
                label: "items.blockedDestinations.label",
                hint: "items.blockedDestinations.hint",
                icon: BanIcon,
            },
        ],
    },
    {
        label: "groups.system",
        items: [
            {
                to: "/system",
                label: "items.backup.label",
                hint: "items.backup.hint",
                icon: DatabaseBackupIcon,
            },
        ],
    },
]

// Portal da empresa: contas SIP, DIDs e chamadas dos itens que o usuário pode ver; só o admin gerencia usuários.
export const portalNavGroups = (isTenantAdmin: boolean): NavGroup[] => [
    {
        label: "groups.myCompany",
        items: [
            {
                to: "/portal",
                label: "items.portalSipAccounts.label",
                hint: "items.portalSipAccounts.hint",
                icon: UserRoundIcon,
            },
            {
                to: "/portal/dids",
                label: "items.portalDids.label",
                hint: "items.portalDids.hint",
                icon: PhoneIncomingIcon,
            },
            { to: "/portal/cdrs", label: "items.portalCdrs.label", hint: "items.portalCdrs.hint", icon: HistoryIcon },
            ...(isTenantAdmin
                ? [
                      {
                          to: "/portal/users",
                          label: "items.portalUsers.label",
                          hint: "items.portalUsers.hint",
                          icon: UsersIcon,
                      },
                  ]
                : []),
        ],
    },
]

// "/" só vale na raiz; as demais valem também nas sub-rotas (/tenants/123).
export const isNavActive = (pathname: string, to: string) =>
    to === "/" || to === "/portal" ? pathname === to : pathname === to || pathname.startsWith(`${to}/`)

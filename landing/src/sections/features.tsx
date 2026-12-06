// Bento de recursos: cada cartão mostra um pedaço real do produto como fundo, sem número inventado.
import { Activity, Building2, DatabaseZap, LayoutDashboard, PhoneCall, Route, ShieldCheck } from "lucide-react"
import type { ReactNode } from "react"
import { Section } from "@/components/section"
import { BentoCard, BentoGrid } from "@/components/ui/bento-grid"
import type { Content } from "@/content/pt-BR"
import { useLang } from "@/lib/i18n"
import { cn } from "@/lib/utils"

const Mono = ({ children, className }: { children: ReactNode; className?: string }) => (
    <span className={cn("font-mono text-xs", className)}>{children}</span>
)

const Pill = ({ children }: { children: ReactNode }) => (
    <span className="border-border bg-muted rounded-full border px-3 py-1 font-mono text-xs whitespace-nowrap">
        {children}
    </span>
)

// Fundo de cada cartão: altura fixa, esmaecido embaixo para o texto respirar.
const Visual = ({ children }: { children: ReactNode }) => (
    <div className="flex h-36 flex-col justify-center gap-2 mask-[linear-gradient(to_bottom,black_65%,transparent)] px-4 pt-4">
        {children}
    </div>
)

const tenantDomains = ["acme", "loja", "clinica"]

const buildCards = (c: Content["features"]) => [
    {
        name: c.cards.multitenant.name,
        description: c.cards.multitenant.description,
        Icon: Building2,
        className: "lg:col-span-2",
        href: "#arquitetura",
        cta: c.cards.multitenant.cta,
        background: (
            <Visual>
                {tenantDomains.map((name, index) => (
                    <div
                        key={name}
                        className="border-border bg-background flex items-center justify-between rounded-lg border px-3 py-2"
                    >
                        <Mono>{`${name}.voip.example.com`}</Mono>
                        <span className="text-muted-foreground hidden text-xs sm:inline">{c.tenants[index]}</span>
                    </div>
                ))}
            </Visual>
        ),
    },
    {
        name: c.cards.lcr.name,
        description: c.cards.lcr.description,
        Icon: Route,
        className: "lg:col-span-1",
        href: "#arquitetura",
        cta: c.cards.lcr.cta,
        background: (
            <Visual>
                {[
                    ["55", c.groups[0]],
                    ["5511", c.groups[1]],
                    ["55119", c.groups[2]],
                ].map(([prefix, group]) => (
                    <div
                        key={prefix}
                        className="border-border bg-background flex items-center gap-3 rounded-lg border px-3 py-2"
                    >
                        <Mono className="text-chart-1 w-14">{prefix}</Mono>
                        <span className="text-muted-foreground text-xs">{group}</span>
                    </div>
                ))}
            </Visual>
        ),
    },
    {
        name: c.cards.cdr.name,
        description: c.cards.cdr.description,
        Icon: DatabaseZap,
        className: "lg:col-span-1",
        href: "#desempenho",
        cta: c.cards.cdr.cta,
        background: (
            <Visual>
                <div className="flex flex-wrap items-center gap-2">
                    {["Kamailio", "RabbitMQ", "Worker", "PostgreSQL"].map((step, index) => (
                        <span key={step} className="flex items-center gap-2">
                            <Pill>{step}</Pill>
                            {index < 3 ? <span className="text-muted-foreground">→</span> : null}
                        </span>
                    ))}
                </div>
            </Visual>
        ),
    },
    {
        name: c.cards.monitoring.name,
        description: c.cards.monitoring.description,
        Icon: Activity,
        className: "lg:col-span-2",
        href: "#diagnostico",
        cta: c.cards.monitoring.cta,
        background: (
            <Visual>
                {[
                    [c.monitoring.trunkA, c.monitoring.up, "bg-emerald-500"],
                    [c.monitoring.trunkB, c.monitoring.up, "bg-emerald-500"],
                    [c.monitoring.extension, c.monitoring.registered, "bg-emerald-500"],
                    [c.monitoring.queue, c.monitoring.clear, "bg-emerald-500"],
                ].map(([label, state, dot]) => (
                    <div
                        key={label}
                        className="border-border bg-background flex items-center justify-between rounded-lg border px-3 py-1.5"
                    >
                        <span className="flex items-center gap-2 text-xs">
                            <span className={cn("size-2 rounded-full", dot)} />
                            {label}
                        </span>
                        <span className="text-muted-foreground text-xs">{state}</span>
                    </div>
                ))}
            </Visual>
        ),
    },
    {
        name: c.cards.portal.name,
        description: c.cards.portal.description,
        Icon: LayoutDashboard,
        className: "lg:col-span-1",
        href: "#painel",
        cta: c.cards.portal.cta,
        background: (
            <Visual>
                <div className="flex gap-2">
                    <Pill>admin</Pill>
                    <Pill>user</Pill>
                </div>
                <Mono className="text-muted-foreground">/portal</Mono>
            </Visual>
        ),
    },
    {
        name: c.cards.backup.name,
        description: c.cards.backup.description,
        Icon: ShieldCheck,
        className: "lg:col-span-1",
        href: "#painel",
        cta: c.cards.backup.cta,
        background: (
            <Visual>
                <Mono className="border-border bg-background rounded-lg border px-3 py-2">GET /bootstrap/status</Mono>
                <Mono className="text-chart-1">needed: true</Mono>
            </Visual>
        ),
    },
    {
        name: c.cards.caller.name,
        description: c.cards.caller.description,
        Icon: PhoneCall,
        className: "lg:col-span-1",
        href: "#diagnostico",
        cta: c.cards.caller.cta,
        background: (
            <Visual>
                {["P-Asserted-Identity", "Remote-Party-ID", "From"].map((header) => (
                    <Mono key={header} className="border-border bg-background rounded-lg border px-3 py-1.5">
                        {header}
                    </Mono>
                ))}
            </Visual>
        ),
    },
]

export function Features() {
    const { c } = useLang()
    const cards = buildCards(c.features)
    return (
        <Section id="recursos" title={c.features.title} lead={c.features.lead}>
            <BentoGrid className="auto-rows-auto lg:auto-rows-[22rem]">
                {cards.map((card) => (
                    <BentoCard key={card.name} {...card} className={cn("col-span-3 min-h-80", card.className)} />
                ))}
            </BentoGrid>
        </Section>
    )
}

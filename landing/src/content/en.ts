// Landing copy in English (default). Same keys as `pt-BR.ts`; the type is checked against it.
import type { Content } from "./pt-BR"

export const en: Content = {
    meta: {
        title: "Hermes: SIP softswitch for providers",
        description:
            "Hermes is a SIP softswitch for providers: Kamailio and RTPengine with a panel for companies, routes, rates, CDR and monitoring.",
    },
    nav: {
        aria: "Main",
        home: "Hermes, back to top",
        links: {
            features: "Features",
            architecture: "Architecture",
            performance: "Performance",
            panel: "Panel",
            docs: "Docs",
        },
        cta: "See the panel",
        switchTo: "Switch the language to Portuguese",
        switchLabel: "EN",
    },
    hero: {
        title: "From company signup to the call, in one panel",
        lead: "Kamailio routes the signaling, RTPengine relays the media and a single panel handles customer companies, routes, rates, CDR and monitoring.",
        primary: "See the panel",
        secondary: "See what it does",
        alt: "Hermes panel with attempts, answer rate, recent calls and carrier",
    },
    features: {
        title: "Everything a SIP trunking operation needs, in one place",
        lead: "A SIP proxy with a panel, built for the provider's team and for the customer companies' portal.",
        tenants: ["password and IP accounts", "DIDs in stock", "channel limit"],
        groups: ["National group", "Sao Paulo group", "Sao Paulo mobile group"],
        monitoring: {
            trunkA: "Carrier trunk A",
            trunkB: "Carrier trunk B",
            extension: "Extension 1000@acme",
            queue: "CDR queue",
            up: "up",
            registered: "registered",
            clear: "no backlog",
        },
        cards: {
            multitenant: {
                name: "Truly multi-company",
                description:
                    "Each customer company is an isolated tenant, with its own SIP domain, SIP accounts by password or IP, DIDs in stock and a channel limit.",
            },
            lcr: {
                name: "Cost-based LCR routing",
                description:
                    "Prefix to trunk group, with ordered failover and lowest-cost selection. Rates with minimum and increment.",
            },
            cdr: {
                name: "A CDR that never gets lost",
                description:
                    "Kamailio publishes to RabbitMQ and the worker writes it. Worker down: the CDR waits in the queue. Exports CSV, Excel and PDF.",
            },
            monitoring: {
                name: "Monitoring with alerts",
                description:
                    "Trunks, extensions and infrastructure watched, with a webhook alert when something goes down.",
            },
            portal: {
                name: "Company portal",
                description:
                    "Each company signs in to its own portal. The admin manages users, the user reads only what was assigned to them.",
            },
            backup: {
                name: "Backup and first access",
                description:
                    "Encrypted backup and restore. The guided first access creates the super_admin, the base domain and the default plan.",
            },
            caller: {
                name: "Open caller ID and per-company time zone",
                description:
                    "Origin identity in P-Asserted-Identity, Remote-Party-ID and From. CDR and exports in each company's time zone.",
            },
        },
    },
    showcase: {
        title: "The panel, at work",
        lead: "Real Hermes screens, with demo data: three companies, seven SIP accounts and 802 sample calls.",
        tablist: "Panel screens",
        screens: {
            chamadas: {
                title: "Calls (CDR)",
                text: "Every call with origin, destination, company, carrier, duration, SIP code and Q.850 cause. Filter by period and export.",
                alt: "Hermes calls screen with filters and the CDR list",
            },
            contas: {
                title: "Company and SIP accounts",
                text: "Own SIP domain, channel limit, route plan and each company's SIP accounts in one place.",
                alt: "Hermes company screen with the list of SIP accounts",
            },
            empresas: {
                title: "Customer companies",
                text: "All of the provider's companies with domain, channels, plan and status. Signup in a few steps.",
                alt: "Hermes customer companies screen",
            },
        },
    },
    diagnosis: {
        title: "SIP errors explained in plain language",
        lead: "The team understands why the call did not complete without opening a log: each code comes with the reason and the next action.",
        sip: [
            ["SIP 486", "Busy"],
            ["SIP 404", "Number does not exist"],
            ["SIP 408", "No answer from the destination"],
            ["SIP 480", "Destination unavailable"],
            ["SIP 503", "Service unavailable"],
            ["SIP 603", "Declined by the destination"],
        ],
        q850: [
            ["Q.850 16", "Call cleared normally"],
            ["Q.850 17", "User busy"],
            ["Q.850 19", "No answer from the user"],
            ["Q.850 21", "Call rejected"],
            ["Q.850 28", "Invalid number format"],
            ["Q.850 34", "No circuit available"],
        ],
    },
    architecture: {
        title: "Four pieces, each with its own role",
        lead: "Only the proxy and the media relay sit in the call path. The rest handles signup, rates and reports.",
        layers: [
            {
                title: "Signaling",
                tech: "Kamailio 6.0",
                text: "SIP proxy: receives and originates the companies' calls and picks the carrier. Configured only through environment variables.",
            },
            {
                title: "Media",
                tech: "RTPengine",
                text: "Relays the audio without transcoding. Runs in userspace and, on a VPS, can use kernel mode.",
            },
            {
                title: "Control",
                tech: "Fastify API, worker and panel",
                text: "Records, routes, rates and reports. The worker writes the CDR, reloads Kamailio and monitors.",
            },
            {
                title: "Data",
                tech: "PostgreSQL, Redis and RabbitMQ",
                text: "Kamailio reads kam_* views in Postgres. The CDR goes through a durable queue before becoming a row.",
            },
        ],
    },
    performance: {
        title: "Built for load, and the numbers show it",
        lead: "Real load tests with sipp, on the worst setup we had at hand: a laptop, 2 vCPUs and an emulated Kamailio.",
        stats: [
            {
                unit: "calls, no failures",
                text: "At 50 per second, with a peak of 1001 open channels. All 3000 CDRs were written.",
            },
            {
                unit: "concurrent channels",
                text: "On the ramp up to 300 calls per second, with one CDR for every completed call.",
            },
            {
                unit: "ms to list the CDR",
                text: "With 2 million rows in the database. Before, the same list took about 300 ms.",
            },
            { unit: "Kamailio lookups", text: "The 13 views it uses to route calls each answer in under 10 ms." },
        ],
        environment:
            "All of this came from a Mac with an Apple M4, Docker limited to 2 vCPUs and 2 GB, an emulated Kamailio and the load generator on the same machine.",
    },
    docs: {
        menu: "Documentation",
        copy: "Copy code",
        copied: "Copied",
    },
    footer: {
        tagline: "SIP softswitch for providers: routes, rates and records the calls of customer companies.",
        ctaTitle: "See Hermes at work",
        repo: "Source on GitHub",
        productTitle: "Product",
        stackTitle: "Technology",
        top: "Back to top",
    },
}

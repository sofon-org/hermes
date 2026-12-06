// Landing copy in English (default). Same keys as `pt-BR.ts`; the type is checked against it.
import type { Content } from "./pt-BR"

export const en: Content = {
    meta: {
        title: "Hermes: SIP trunking for providers",
        description:
            "Hermes is a SIP trunking platform for providers: Kamailio and RTPengine with a panel for companies, routes, rates, CDR and monitoring.",
    },
    nav: {
        aria: "Main",
        home: "Hermes, back to top",
        links: { features: "Features", architecture: "Architecture", performance: "Performance", panel: "Panel" },
        cta: "See the panel",
        switchTo: "Switch the language to Portuguese",
        switchLabel: "BR",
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
                cta: "See the architecture",
            },
            lcr: {
                name: "Cost-based LCR routing",
                description:
                    "Prefix to trunk group, with ordered failover and lowest-cost selection. Rates with minimum and increment.",
                cta: "See the architecture",
            },
            cdr: {
                name: "A CDR that never gets lost",
                description:
                    "Kamailio publishes to RabbitMQ and the worker writes it. Worker down: the CDR waits in the queue. Exports CSV, Excel and PDF.",
                cta: "See the measurements",
            },
            monitoring: {
                name: "Monitoring with alerts",
                description:
                    "Trunks, extensions and infrastructure watched, with a webhook alert when something goes down.",
                cta: "See the diagnosis",
            },
            portal: {
                name: "Company portal",
                description:
                    "Each company signs in to its own portal. The admin manages users, the user reads only what was assigned to them.",
                cta: "See the panel",
            },
            backup: {
                name: "Backup and first access",
                description:
                    "Encrypted backup and restore. The guided first access creates the super_admin, the base domain and the default plan.",
                cta: "See the panel",
            },
            caller: {
                name: "Open caller ID and per-company time zone",
                description:
                    "Origin identity in P-Asserted-Identity, Remote-Party-ID and From. CDR and exports in each company's time zone.",
                cta: "See the diagnosis",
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
        title: "Measured, not promised",
        lead: "Load test results with sipp, run on the worst scenario we had at hand.",
        stats: [
            { unit: "calls", text: "at 50 per second, peak of 1001 channels: 0 failures and 3000 CDRs written." },
            { unit: "channels", text: "on the ramp up to 300 calls per second, with one CDR per completed call." },
            { unit: "ms", text: "to list the CDR with 2 million rows. Before, about 300 ms." },
            { unit: "views", text: "kam_* that Kamailio queries, all answering in under 10 ms." },
        ],
        environment:
            "Environment: Mac with Apple M4, Docker limited to 2 vCPUs and 2 GB, emulated Kamailio (amd64 on ARM) and the load generator on the same machine. On a Linux VPS Kamailio runs natively and the limit should go up, but that has not been measured yet.",
    },
    footer: { tagline: "SIP trunking platform for providers." },
}

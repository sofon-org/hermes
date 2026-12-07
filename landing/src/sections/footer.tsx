import { ArrowUpIcon } from "lucide-react"
import { useReducedMotion } from "motion/react"
import { buttonVariants } from "@/components/ui/button"
import { Dither } from "@/components/ui/dither"
import { DITHER_ORANGE } from "@/lib/dither-colors"
import { useLang } from "@/lib/i18n"

const anchors = [
    { href: "#recursos", key: "features" },
    { href: "#arquitetura", key: "architecture" },
    { href: "#desempenho", key: "performance" },
    { href: "#painel", key: "panel" },
    { href: "#/docs", key: "docs" },
] as const

const stack = ["Kamailio", "RTPengine", "PostgreSQL", "Redis", "RabbitMQ"]

const REPO_URL = "https://github.com/sofon-org/hermes"

const linkClass = "hover:text-foreground transition-colors"

function GithubMark({ className }: { className?: string }) {
    return (
        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden className={className}>
            <path d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.58.1.79-.25.79-.56v-2c-3.2.7-3.87-1.37-3.87-1.37-.52-1.33-1.28-1.69-1.28-1.69-1.04-.71.08-.7.08-.7 1.15.08 1.76 1.18 1.76 1.18 1.03 1.76 2.69 1.25 3.35.96.1-.74.4-1.25.73-1.54-2.55-.29-5.24-1.28-5.24-5.68 0-1.26.45-2.28 1.18-3.09-.12-.29-.51-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.77 0c2.2-1.49 3.17-1.18 3.17-1.18.62 1.59.23 2.76.11 3.05.74.81 1.18 1.83 1.18 3.09 0 4.41-2.69 5.38-5.25 5.67.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56A11.51 11.51 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5Z" />
        </svg>
    )
}

export function SiteFooter() {
    const { c } = useLang()
    const reduce = useReducedMotion()
    return (
        <footer className="border-border relative isolate overflow-hidden border-t">
            <Dither
                pattern="dunes"
                colors={DITHER_ORANGE}
                dotSize={2}
                intensity={0.7}
                speed={reduce ? 0 : 0.5}
                aria-hidden
                className="absolute inset-x-0 bottom-0 -z-10 h-full mask-[linear-gradient(to_top,black_10%,transparent_70%)] opacity-35"
            />
            <div className="mx-auto max-w-6xl px-6">
                <div className="flex flex-col items-center gap-6 py-16 text-center sm:py-20">
                    <h2 className="max-w-2xl text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
                        {c.footer.ctaTitle}
                    </h2>
                    <div className="flex flex-col items-center gap-3 sm:flex-row">
                        <a
                            href="#painel"
                            className={buttonVariants({
                                className: "h-11 rounded-full px-6 text-sm transition-transform active:scale-95",
                            })}
                        >
                            {c.nav.cta}
                        </a>
                        <a
                            href={REPO_URL}
                            target="_blank"
                            rel="noreferrer"
                            className={buttonVariants({
                                variant: "outline",
                                className: "h-11 gap-2 rounded-full px-6 text-sm transition-transform active:scale-95",
                            })}
                        >
                            <GithubMark className="size-4" />
                            {c.footer.repo}
                        </a>
                    </div>
                </div>
                <div className="border-border grid gap-10 border-t py-12 md:grid-cols-[1.6fr_1fr_1.2fr]">
                    <div className="flex flex-col gap-4">
                        <a href="#topo" aria-label={c.nav.home} className="inline-flex w-fit">
                            <img
                                src="/logo-light.png"
                                alt="Hermes"
                                width={1000}
                                height={267}
                                className="h-8 w-auto dark:hidden"
                            />
                            <img
                                src="/logo-dark.png"
                                alt="Hermes"
                                width={1000}
                                height={248}
                                className="hidden h-8 w-auto dark:block"
                            />
                        </a>
                        <p className="text-muted-foreground max-w-xs text-sm text-pretty">{c.footer.tagline}</p>
                    </div>
                    <nav aria-label={c.footer.productTitle}>
                        <h3 className="text-foreground text-sm font-semibold">{c.footer.productTitle}</h3>
                        <ul className="text-muted-foreground mt-4 flex flex-col gap-2.5 text-sm">
                            {anchors.map((link) => (
                                <li key={link.href}>
                                    <a href={link.href} className={linkClass}>
                                        {c.nav.links[link.key]}
                                    </a>
                                </li>
                            ))}
                        </ul>
                    </nav>
                    <div>
                        <h3 className="text-foreground text-sm font-semibold">{c.footer.stackTitle}</h3>
                        <ul className="mt-4 flex flex-wrap gap-2">
                            {stack.map((item) => (
                                <li
                                    key={item}
                                    className="border-border bg-card/60 text-muted-foreground rounded-full border px-3 py-1 font-mono text-xs backdrop-blur-sm"
                                >
                                    {item}
                                </li>
                            ))}
                        </ul>
                    </div>
                </div>
                <div className="border-border text-muted-foreground flex items-center justify-between gap-4 border-t py-5 text-xs">
                    <span className="inline-flex items-center gap-4">
                        <span>© {new Date().getFullYear()} Hermes</span>
                        <a
                            href={REPO_URL}
                            target="_blank"
                            rel="noreferrer"
                            aria-label={c.footer.repo}
                            className={linkClass}
                        >
                            <GithubMark className="size-4" />
                        </a>
                    </span>
                    <a href="#topo" className={`${linkClass} inline-flex items-center gap-1.5`}>
                        {c.footer.top}
                        <ArrowUpIcon className="size-3.5" aria-hidden />
                    </a>
                </div>
            </div>
        </footer>
    )
}

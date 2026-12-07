// Barra flutuante: logo, âncoras das seções, idioma e troca de tema animada.
import { LanguagesIcon } from "lucide-react"
import { AnimatedThemeToggler } from "@/components/ui/animated-theme-toggler"
import { buttonVariants } from "@/components/ui/button"
import { useLang } from "@/lib/i18n"

const links = [
    { href: "#recursos", key: "features" },
    { href: "#arquitetura", key: "architecture" },
    { href: "#desempenho", key: "performance" },
    { href: "#painel", key: "panel" },
    { href: "#/docs", key: "docs" },
] as const

export function SiteNav() {
    const { lang, setLang, c } = useLang()
    return (
        <header className="fixed inset-x-0 top-3 z-50 px-4">
            <nav
                aria-label={c.nav.aria}
                className="border-border bg-background/70 mx-auto flex h-12 max-w-3xl items-center justify-between rounded-full border pr-2 pl-4 backdrop-blur-md"
            >
                <a href="#topo" aria-label={c.nav.home} className="flex items-center">
                    <span className="flex">
                        <img
                            src="/logo-light.png"
                            alt="Hermes"
                            width={1000}
                            height={267}
                            className="block h-7 w-auto dark:hidden"
                        />
                        <img
                            src="/logo-dark.png"
                            alt="Hermes"
                            width={1000}
                            height={248}
                            className="hidden h-7 w-auto dark:block"
                        />
                    </span>
                </a>
                <ul className="hidden items-center gap-1 md:flex">
                    {links.map((link) => (
                        <li key={link.href}>
                            <a
                                href={link.href}
                                className="text-muted-foreground hover:text-foreground rounded-full px-3 py-1.5 text-sm transition-colors"
                            >
                                {c.nav.links[link.key]}
                            </a>
                        </li>
                    ))}
                </ul>
                <div className="flex items-center gap-1">
                    <button
                        type="button"
                        onClick={() => setLang(lang === "en" ? "pt-BR" : "en")}
                        aria-label={c.nav.switchTo}
                        className={buttonVariants({
                            variant: "ghost",
                            className: "h-8 gap-1.5 rounded-full px-2.5 text-xs font-medium",
                        })}
                    >
                        <LanguagesIcon className="size-4" aria-hidden />
                        {c.nav.switchLabel}
                    </button>
                    <AnimatedThemeToggler
                        className={buttonVariants({ variant: "ghost", size: "icon", className: "size-8 rounded-full" })}
                    />
                    <a
                        href="#painel"
                        className={buttonVariants({
                            className: "h-8 rounded-full px-4 text-sm transition-transform active:scale-95",
                        })}
                    >
                        {c.nav.cta}
                    </a>
                </div>
            </nav>
        </header>
    )
}

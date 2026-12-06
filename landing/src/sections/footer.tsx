import { useLang } from "@/lib/i18n"

export function SiteFooter() {
    const { c } = useLang()
    return (
        <footer className="border-border border-t">
            <div className="text-muted-foreground mx-auto flex max-w-6xl flex-col items-start justify-between gap-4 px-6 py-8 text-sm sm:flex-row sm:items-center">
                <span className="inline-flex">
                    <img
                        src="/logo-light.png"
                        alt="Hermes"
                        width={1000}
                        height={267}
                        className="h-7 w-auto dark:hidden"
                    />
                    <img
                        src="/logo-dark.png"
                        alt="Hermes"
                        width={1000}
                        height={248}
                        className="hidden h-7 w-auto dark:block"
                    />
                </span>
                <p>{c.footer.tagline}</p>
            </div>
        </footer>
    )
}

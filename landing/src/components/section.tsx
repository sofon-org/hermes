// Moldura comum das seções: âncora, largura e cabeçalho (título + texto de apoio).
import type { ReactNode } from "react"
import { cn } from "@/lib/utils"

type SectionProps = { id: string; title: string; lead: string; children: ReactNode; className?: string }

export function Section({ id, title, lead, children, className }: SectionProps) {
    return (
        <section id={id} className={cn("mx-auto w-full max-w-6xl scroll-mt-20 px-6 py-14 sm:py-16", className)}>
            <header className="mb-10 max-w-2xl">
                <h2 className="text-3xl font-semibold tracking-tight text-balance sm:text-4xl">{title}</h2>
                <p className="text-muted-foreground mt-4 text-base text-pretty">{lead}</p>
            </header>
            {children}
        </section>
    )
}

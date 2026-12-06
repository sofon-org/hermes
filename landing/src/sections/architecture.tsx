// Arquitetura em quatro camadas: o que roda, em quê e por quê (ADRs do projeto).
import { ArrowRight, Cpu, Database, Radio, Server } from "lucide-react"
import { Section } from "@/components/section"
import { useLang } from "@/lib/i18n"

const icons = [Radio, Cpu, Server, Database]

export function Architecture() {
    const { c } = useLang()
    return (
        <Section id="arquitetura" title={c.architecture.title} lead={c.architecture.lead}>
            <ol className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                {c.architecture.layers.map(({ title, tech, text }, index) => {
                    const Icon = icons[index] ?? Radio
                    return (
                        <li
                            key={title}
                            className="group border-border bg-card hover:border-primary/40 relative flex flex-col gap-3 rounded-xl border p-5 transition-colors duration-300"
                        >
                            <div className="flex items-center justify-between">
                                <span className="bg-primary/15 text-chart-1 flex size-10 items-center justify-center rounded-lg">
                                    <Icon className="size-5" />
                                </span>
                                <span className="text-muted-foreground font-mono text-xs">0{index + 1}</span>
                            </div>
                            <h3 className="text-lg font-semibold">{title}</h3>
                            <p className="text-chart-1 font-mono text-xs">{tech}</p>
                            <p className="text-muted-foreground text-sm">{text}</p>
                            {index < c.architecture.layers.length - 1 ? (
                                <span
                                    aria-hidden
                                    className="border-border bg-background text-primary absolute top-1/2 -right-[22px] z-10 hidden size-7 -translate-y-1/2 items-center justify-center rounded-full border transition-transform duration-300 group-hover:translate-x-0.5 lg:flex"
                                >
                                    <ArrowRight className="size-3.5" />
                                </span>
                            ) : null}
                        </li>
                    )
                })}
            </ol>
        </Section>
    )
}

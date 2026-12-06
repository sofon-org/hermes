// Só números medidos (docs/performance-medicoes.md), com o ambiente dito na cara.
import { Section } from "@/components/section"
import { NumberTicker } from "@/components/ui/number-ticker"
import { useLang } from "@/lib/i18n"

// valores medidos (docs/performance-medicoes.md), na ordem dos textos de `content`
const values = [3000, 4500, 9, 13]

export function Performance() {
    const { c } = useLang()
    return (
        <Section id="desempenho" title={c.performance.title} lead={c.performance.lead}>
            <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {c.performance.stats.map((stat, index) => (
                    <div key={stat.unit} className="border-border bg-card rounded-xl border p-6">
                        <dt className="flex flex-col gap-1">
                            <NumberTicker
                                value={values[index] ?? 0}
                                className="text-primary text-5xl font-semibold tracking-tight tabular-nums"
                            />
                            <span className="text-foreground text-base font-medium">{stat.unit}</span>
                        </dt>
                        <dd className="text-muted-foreground mt-3 text-sm">{stat.text}</dd>
                    </div>
                ))}
            </dl>
            <p className="text-muted-foreground mt-6 max-w-3xl text-sm">{c.performance.environment}</p>
        </Section>
    )
}

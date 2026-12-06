// O diferencial do painel: código SIP e causa Q.850 explicados no idioma da página, num letreiro que para sob reduced motion.
import { Section } from "@/components/section"
import { Marquee } from "@/components/ui/marquee"
import { useLang } from "@/lib/i18n"
import { cn } from "@/lib/utils"

// Q.850 16 é encerramento normal (não é erro); todo o resto é falha e vai em vermelho.
const Chip = ({ code, text }: { code: string; text: string }) => (
    <div className="border-border bg-card flex items-center gap-3 rounded-full border px-4 py-2 whitespace-nowrap">
        <span className={cn("font-mono text-xs", code === "Q.850 16" ? "text-emerald-400" : "text-destructive")}>
            {code}
        </span>
        <span className="text-sm">{text}</span>
    </div>
)

export function Diagnosis() {
    const { c } = useLang()
    return (
        <Section id="diagnostico" title={c.diagnosis.title} lead={c.diagnosis.lead}>
            <div className="-mx-6 flex flex-col gap-3 mask-[linear-gradient(to_right,transparent,black_10%,black_90%,transparent)]">
                <Marquee pauseOnHover className="[--duration:40s]">
                    {c.diagnosis.sip.map(([code, text]) => (
                        <Chip key={code} code={code} text={text} />
                    ))}
                </Marquee>
                <Marquee reverse pauseOnHover className="[--duration:46s]">
                    {c.diagnosis.q850.map(([code, text]) => (
                        <Chip key={code} code={code} text={text} />
                    ))}
                </Marquee>
            </div>
        </Section>
    )
}

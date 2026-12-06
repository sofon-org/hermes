// Faixa das últimas 24 h em 48 blocos de 30 min (estilo Uptime Kuma): verde no ar, vermelho caído, cinza sem dado.
// Passar o mouse num bloco abre na hora a janela de horário e o estado.
import { format } from "date-fns"
import { useState } from "react"
import { useTranslation } from "react-i18next"
import { BLOCK_MINUTES, blockLabel } from "@/hooks/use-monitoring"
import { cn } from "@/lib/utils"
import type { UptimeStripProps } from "./types"

export function UptimeStrip({ blocks, now = Date.now() }: UptimeStripProps) {
    const { t } = useTranslation("monitoring")
    const [active, setActive] = useState<number | null>(null)
    const range = (index: number) => {
        const end = now - (blocks.length - 1 - index) * BLOCK_MINUTES * 60_000
        return `${format(end - BLOCK_MINUTES * 60_000, "dd/MM HH:mm")} - ${format(end, "HH:mm")}`
    }
    const state = active === null ? null : blocks[active]
    return (
        <div className="relative" onPointerLeave={() => setActive(null)}>
            {active !== null && state ? (
                <div
                    className="bg-popover text-popover-foreground pointer-events-none absolute bottom-full z-10 mb-2 -translate-x-1/2 rounded-lg border px-2.5 py-1.5 text-center text-[11px] leading-tight whitespace-nowrap shadow-md"
                    // limita para o balão não vazar pelas bordas do cartão
                    style={{ left: `${Math.min(80, Math.max(20, ((active + 0.5) / blocks.length) * 100))}%` }}
                >
                    <p
                        className={cn(
                            "font-medium",
                            state === "up" && "text-emerald-500",
                            state === "down" && "text-red-500",
                        )}
                    >
                        {blockLabel(state)}
                    </p>
                    <p className="text-muted-foreground mt-0.5 tabular-nums">{range(active)}</p>
                </div>
            ) : null}
            <div className="flex h-6 items-stretch gap-[2px]" role="img" aria-label={t("uptime.label")}>
                {blocks.map((block, index) => (
                    <span
                        // blocos são posicionais e nunca reordenam
                        // biome-ignore lint/suspicious/noArrayIndexKey: posição é a identidade
                        key={index}
                        onPointerEnter={() => setActive(index)}
                        className={cn(
                            "min-w-0 flex-1 rounded-[2px] transition-opacity",
                            active !== null && active !== index && "opacity-60",
                            block === "up" && "bg-emerald-500",
                            block === "down" && "bg-red-500",
                            block === "unknown" && "bg-muted-foreground/15",
                        )}
                    />
                ))}
            </div>
        </div>
    )
}

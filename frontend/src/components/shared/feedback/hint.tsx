// Dica ao passar o mouse ou focar, no lugar do atributo HTML `title` (que não respeita o tema, não aparece no toque e
// não é lido de forma confiável). O filho precisa ser um único elemento que aceite ref e props (botão, link, célula...).
// Sem texto não envolve nada.
import type { ReactElement, ReactNode } from "react"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"

type HintProps = {
    label: ReactNode
    children: ReactElement
    side?: "top" | "right" | "bottom" | "left"
}

export function Hint({ label, children, side }: HintProps) {
    if (!label) return children
    return (
        <Tooltip>
            <TooltipTrigger render={children} />
            <TooltipContent side={side} className="[overflow-wrap:anywhere]">
                {label}
            </TooltipContent>
        </Tooltip>
    )
}

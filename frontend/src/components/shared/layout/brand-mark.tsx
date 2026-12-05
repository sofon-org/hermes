// Marca do Hermes (quadrado arredondado esmeralda com telefone), a mesma na sidebar e no login.
import { PhoneCallIcon } from "lucide-react"
import { cn } from "@/lib/utils"

export function BrandMark({ className }: { className?: string }) {
    return (
        <span
            className={cn(
                "bg-primary text-primary-foreground grid size-7 shrink-0 place-items-center rounded-lg [&>svg]:size-[55%]",
                className,
            )}
        >
            <PhoneCallIcon />
        </span>
    )
}

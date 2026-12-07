// Logo completa do Hermes: `bottom` (nome embaixo da cabeça) ou `right` (nome à direita). Clara no tema claro, escura no escuro.
import { cn } from "@/lib/utils"

export function BrandLogo({ variant = "bottom", className }: { variant?: "bottom" | "right"; className?: string }) {
    return (
        <span className={cn("block", variant === "right" ? "aspect-[1000/270]" : "aspect-[1000/760]", className)}>
            <img
                src={`/white-text-${variant === "right" ? "right" : "bot"}-logo.png`}
                alt="Hermes"
                className="h-auto w-full dark:hidden"
            />
            <img
                src={`/dark-text-${variant === "right" ? "right" : "bot"}-logo.png`}
                alt="Hermes"
                className="hidden h-auto w-full dark:block"
            />
        </span>
    )
}

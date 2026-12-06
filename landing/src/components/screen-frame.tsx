// Moldura de navegador em volta de um print real do painel, com o feixe de borda do MagicUI.
import { BorderBeam } from "@/components/ui/border-beam"
import { cn } from "@/lib/utils"

type ScreenFrameProps = { children: React.ReactNode; className?: string }

export function ScreenFrame({ children, className }: ScreenFrameProps) {
    return (
        <div
            className={cn(
                "border-border bg-card shadow-primary/10 relative overflow-hidden rounded-2xl border shadow-2xl",
                className,
            )}
        >
            <div className="border-border flex items-center gap-2 border-b px-4 py-3">
                <span className="bg-muted-foreground/30 size-2.5 rounded-full" />
                <span className="bg-muted-foreground/30 size-2.5 rounded-full" />
                <span className="bg-muted-foreground/30 size-2.5 rounded-full" />
            </div>
            {children}
            <BorderBeam size={120} duration={8} colorFrom="#fbbf24" colorTo="#e4572e" />
        </div>
    )
}

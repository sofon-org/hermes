// Corpo rolável de dialog: o grid com `minmax(0,1fr)` dá altura (linha) e largura (coluna) definidas ao ScrollArea, sem isso
// o conteúdo vaza por cima do rodapé, não rola e texto sem quebra alarga o dialog por fora. Cabeçalho e rodapé do dialog ficam fixos (mesmo padrão do sofon-pabx).
import type { ReactNode } from "react"
import { ScrollArea } from "@/components/ui/scroll-area"

// Recuo de 4px por dentro e margem negativa por fora: o viewport corta o que passa da borda (anel de foco, borda de campo e
// botão outline), e assim o alinhamento com o cabeçalho não muda.
export function DialogScrollArea({ children }: { children: ReactNode }) {
    return (
        <div className="-m-1 grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)] grid-rows-[minmax(0,1fr)]">
            <ScrollArea className="min-h-0 min-w-0">
                <div className="p-1">{children}</div>
            </ScrollArea>
        </div>
    )
}

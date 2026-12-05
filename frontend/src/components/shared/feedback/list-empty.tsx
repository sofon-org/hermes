// Estado vazio padrão das listagens (ícone, título e dica), com borda tracejada.
import type { ReactNode } from "react"
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"

// `action`: botão opcional abaixo do texto (ex: levar ao cadastro que falta). `illustration` (ex: <Mascot />) troca o ícone.
type ListEmptyProps = {
    icon?: ReactNode
    illustration?: ReactNode
    title: string
    description?: string
    action?: ReactNode
}

export function ListEmpty({ icon, illustration, title, description, action }: ListEmptyProps) {
    return (
        <Empty className="border">
            <EmptyHeader>
                {illustration ?? <EmptyMedia variant="icon">{icon}</EmptyMedia>}
                <EmptyTitle>{title}</EmptyTitle>
                {description ? <EmptyDescription>{description}</EmptyDescription> : null}
            </EmptyHeader>
            {action ? <EmptyContent>{action}</EmptyContent> : null}
        </Empty>
    )
}

// Print do painel na versão do tema ativo (a landing troca claro e escuro sem recarregar).
import { cn } from "@/lib/utils"

type Props = { id: string; alt: string; className?: string; loading?: "lazy" }

export function ThemedScreen({ id, alt, className, loading }: Props) {
    return (
        <>
            <img
                src={`/screens/${id}-light.jpg`}
                alt={alt}
                width={1470}
                height={640}
                loading={loading}
                className={cn(className, "dark:hidden")}
            />
            <img
                src={`/screens/${id}-dark.jpg`}
                alt=""
                aria-hidden="true"
                width={1470}
                height={640}
                loading={loading}
                className={cn(className, "hidden dark:block")}
            />
        </>
    )
}

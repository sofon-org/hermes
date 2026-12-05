// Abas com o visual padrão do shadcn (lista em muted, aba ativa em destaque) e Motion: o destaque desliza entre as abas
// (layoutId) e o conteúdo troca com fade curto (sem deslocamento).
import { AnimatePresence, motion, useReducedMotion } from "motion/react"
import { type ReactNode, useId } from "react"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { cn } from "@/lib/utils"

export type AnimatedTabItem = { value: string; label: ReactNode }

type AnimatedTabsProps = {
    value: string
    onValueChange: (value: string) => void
    items: readonly AnimatedTabItem[]
    // abas ocupam a largura toda (listas estreitas, dialog)
    fullWidth?: boolean
    // muitas abas: quebra em grade (2 colunas no celular, 4 no tablet, uma linha só em tela larga) em vez de rolar escondido
    wrap?: boolean
    className?: string
    // classes do painel animado (ex: flex-1 e min-h-0 para o conteúdo rolar dentro de um dialog)
    panelClassName?: string
    // conteúdo da aba ativa: só ele monta, então cada aba busca dados sob demanda
    children?: ReactNode
}

export function AnimatedTabs({
    value,
    onValueChange,
    items,
    fullWidth,
    wrap,
    className,
    panelClassName,
    children,
}: AnimatedTabsProps) {
    const pillId = useId()
    const reduce = useReducedMotion()

    return (
        <Tabs value={value} onValueChange={(next) => onValueChange(String(next))} className={className}>
            {/* sem barra de rolagem visível: em telas estreitas as abas rolam com o dedo (ou quebram, com `wrap`) */}
            {/* overflow-x liga overflow-y: sem `overflow-y-hidden` a roda do mouse rola esta faixa (a barra de abas "anda") e sem
                `shrink-0` um pai de altura limitada a espreme */}
            <div
                className={cn(
                    !wrap &&
                        "shrink-0 [scrollbar-width:none] overflow-x-auto overflow-y-hidden [&::-webkit-scrollbar]:hidden",
                )}
            >
                <TabsList
                    className={cn(
                        fullWidth && "w-full",
                        wrap &&
                            "grid w-full grid-cols-2 gap-0.5 group-data-horizontal/tabs:h-auto sm:grid-cols-4 xl:flex xl:w-fit",
                    )}
                >
                    {items.map((item) => (
                        <TabsTrigger
                            key={item.value}
                            value={item.value}
                            // o fundo da aba ativa é o destaque animado abaixo, o do próprio trigger fica transparente
                            className={cn(
                                "data-active:bg-transparent dark:data-active:border-transparent dark:data-active:bg-transparent",
                                wrap && "h-7",
                            )}
                        >
                            {item.value === value ? (
                                <motion.span
                                    layoutId={pillId}
                                    className="bg-background dark:border-input dark:bg-input/30 absolute inset-0 rounded-md dark:border"
                                    transition={
                                        reduce ? { duration: 0 } : { type: "spring", stiffness: 500, damping: 38 }
                                    }
                                />
                            ) : null}
                            <span className="relative z-10 min-w-0">{item.label}</span>
                        </TabsTrigger>
                    ))}
                </TabsList>
            </div>
            {children !== undefined ? (
                <AnimatePresence mode="wait" initial={false}>
                    <motion.div
                        key={value}
                        role="tabpanel"
                        className={panelClassName}
                        // só opacidade: o deslocamento em y vazava alguns px para fora do painel e acendia a barra de rolagem do dialog
                        initial={reduce ? false : { opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={reduce ? undefined : { opacity: 0 }}
                        transition={{ duration: 0.14, ease: "easeOut" }}
                    >
                        {children}
                    </motion.div>
                </AnimatePresence>
            ) : null}
        </Tabs>
    )
}

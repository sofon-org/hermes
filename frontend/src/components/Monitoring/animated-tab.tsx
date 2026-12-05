// Aba com sublinhado que desliza entre as abas (layoutId) e painel que entra com fade e subida de 6px.
import { motion, useReducedMotion } from "motion/react"
import { TabsTrigger } from "@/components/ui/tabs"
import type { AnimatedTabPanelProps, AnimatedTabTriggerProps } from "./types"

const EASE = [0.22, 1, 0.36, 1] as const

export function AnimatedTabTrigger({ value, active, children }: AnimatedTabTriggerProps) {
    const reduce = useReducedMotion()
    return (
        <TabsTrigger value={value} className="px-3 text-[13px] after:hidden">
            {children}
            {active ? (
                <motion.span
                    layoutId="monitoring-tab-underline"
                    transition={reduce ? { duration: 0 } : { duration: 0.28, ease: EASE }}
                    className="bg-foreground absolute inset-x-0 -bottom-[5px] h-0.5 rounded-full"
                />
            ) : null}
        </TabsTrigger>
    )
}

export function AnimatedTabPanel({ children }: AnimatedTabPanelProps) {
    const reduce = useReducedMotion()
    return (
        <motion.div
            initial={reduce ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22, ease: EASE }}
            className="space-y-3"
        >
            {children}
        </motion.div>
    )
}

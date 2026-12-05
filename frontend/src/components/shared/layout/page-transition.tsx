// Entrada suave de cada tela (fade e 6px de subida) ao trocar de rota. Sem animação com prefers-reduced-motion.
import { useLocation } from "@tanstack/react-router"
import { motion, useReducedMotion } from "motion/react"
import type { ReactNode } from "react"

export function PageTransition({ children }: { children: ReactNode }) {
    const { pathname } = useLocation()
    const reduce = useReducedMotion()
    return (
        <motion.div
            key={pathname}
            initial={reduce ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
        >
            {children}
        </motion.div>
    )
}

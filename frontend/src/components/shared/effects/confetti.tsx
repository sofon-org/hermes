// Confete de comemoração (canvas-confetti): duas rajadas laterais e uma explosão central; não roda com movimento reduzido.
import confetti from "canvas-confetti"
import { useReducedMotion } from "motion/react"
import { useEffect } from "react"

const COLORS = ["#34d399", "#10b981", "#6ee7b7", "#fbbf24", "#60a5fa", "#f472b6"]

export function Confetti({ run }: { run: boolean }) {
    const reduce = useReducedMotion()

    useEffect(() => {
        if (!run || reduce) return
        const base = { colors: COLORS, disableForReducedMotion: true, zIndex: 100 }
        confetti({ ...base, particleCount: 90, spread: 80, startVelocity: 45, origin: { x: 0.5, y: 0.45 } })
        const side = setTimeout(() => {
            confetti({ ...base, particleCount: 50, angle: 60, spread: 60, origin: { x: 0, y: 0.7 } })
            confetti({ ...base, particleCount: 50, angle: 120, spread: 60, origin: { x: 1, y: 0.7 } })
        }, 250)
        return () => {
            clearTimeout(side)
            confetti.reset()
        }
    }, [run, reduce])

    return null
}

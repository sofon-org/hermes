// Primeira tela: promessa, duas ações e o painel de CDR como produto real. O Dither é o único efeito da página.
import { useReducedMotion } from "motion/react"
import * as motion from "motion/react-client"
import { ScreenFrame } from "@/components/screen-frame"
import { ThemedScreen } from "@/components/themed-screen"
import { buttonVariants } from "@/components/ui/button"
import { Dither } from "@/components/ui/dither"
import { DITHER_ORANGE } from "@/lib/dither-colors"
import { useLang } from "@/lib/i18n"

export function Hero() {
    const reduce = useReducedMotion()
    const { c } = useLang()
    return (
        <section
            id="topo"
            className="relative isolate flex min-h-svh flex-col justify-center overflow-hidden pt-28 pb-16"
        >
            <Dither
                pattern="aurora"
                colors={DITHER_ORANGE}
                dotSize={2}
                intensity={0.6}
                speed={reduce ? 0 : 0.6}
                aria-hidden
                className="absolute inset-0 -z-10 mask-[linear-gradient(to_bottom,black_30%,transparent)] opacity-60"
            />
            <div className="mx-auto w-full max-w-6xl px-6">
                <motion.div
                    initial={reduce ? false : { opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.6, ease: "easeOut" }}
                    className="mx-auto max-w-3xl text-center"
                >
                    <h1 className="text-4xl font-semibold tracking-tight text-balance sm:text-6xl">{c.hero.title}</h1>
                    <p className="text-muted-foreground mx-auto mt-6 max-w-2xl text-base text-pretty sm:text-lg">
                        {c.hero.lead}
                    </p>
                    <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
                        <a
                            href="#painel"
                            className={buttonVariants({
                                className: "h-11 rounded-full px-6 text-sm transition-transform active:scale-95",
                            })}
                        >
                            {c.hero.primary}
                        </a>
                        <a
                            href="#recursos"
                            className={buttonVariants({
                                variant: "outline",
                                className: "h-11 rounded-full px-6 text-sm transition-transform active:scale-95",
                            })}
                        >
                            {c.hero.secondary}
                        </a>
                    </div>
                </motion.div>
                <motion.div
                    initial={reduce ? false : { opacity: 0, y: 32 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.8, delay: 0.15, ease: "easeOut" }}
                    className="mx-auto mt-14 max-w-4xl"
                >
                    <ScreenFrame>
                        <ThemedScreen id="painel" alt={c.hero.alt} className="block w-full" />
                    </ScreenFrame>
                </motion.div>
            </div>
        </section>
    )
}

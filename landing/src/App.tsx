// Landing de apresentação do Hermes: uma página, uma seção por tela, só conteúdo real do projeto.
import { SiteNav } from "@/components/site-nav"
import { Architecture } from "@/sections/architecture"
import { Diagnosis } from "@/sections/diagnosis"
import { Features } from "@/sections/features"
import { SiteFooter } from "@/sections/footer"
import { Hero } from "@/sections/hero"
import { Performance } from "@/sections/performance"
import { Showcase } from "@/sections/showcase"

export default function App() {
    return (
        <>
            <SiteNav />
            <main>
                <Hero />
                <Features />
                <Showcase />
                <Diagnosis />
                <Architecture />
                <Performance />
            </main>
            <SiteFooter />
        </>
    )
}

// Landing de apresentação do Hermes: uma página, uma seção por tela, só conteúdo real do projeto. "#/docs" abre a documentação.
import { useEffect } from "react"
import { DocsPage } from "@/components/docs-page"
import { SiteNav } from "@/components/site-nav"
import { parseRoute, useHash } from "@/lib/route"
import { Architecture } from "@/sections/architecture"
import { Diagnosis } from "@/sections/diagnosis"
import { Features } from "@/sections/features"
import { SiteFooter } from "@/sections/footer"
import { Hero } from "@/sections/hero"
import { Performance } from "@/sections/performance"
import { Showcase } from "@/sections/showcase"

export default function App() {
    const hash = useHash()
    const { docs, slug } = parseRoute(hash)

    // trocar de tela troca o conteúdo da página: docs começam no topo, e a âncora da landing (#recursos) rola depois de montar
    useEffect(() => {
        if (docs) window.scrollTo(0, 0)
        else document.getElementById(hash.slice(1))?.scrollIntoView()
    }, [docs, hash])

    return (
        <>
            <SiteNav />
            {docs ? (
                <DocsPage slug={slug} />
            ) : (
                <main>
                    <Hero />
                    <Features />
                    <Showcase />
                    <Diagnosis />
                    <Architecture />
                    <Performance />
                </main>
            )}
            <SiteFooter />
        </>
    )
}

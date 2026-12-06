// Idioma da landing: inglês é o padrão, pt-BR opcional. Escolha em localStorage ("hermes.language", mesma chave do
// painel); sem escolha segue o navegador. Sem biblioteca: são só dois dicionários tipados em src/content.
import { createContext, type ReactNode, useContext, useEffect, useMemo, useState } from "react"
import { en } from "@/content/en"
import { type Content, ptBR } from "@/content/pt-BR"

export type Lang = "en" | "pt-BR"

const STORAGE_KEY = "hermes.language"
const dictionaries: Record<Lang, Content> = { en, "pt-BR": ptBR }

const detect = (): Lang => {
    try {
        const stored = localStorage.getItem(STORAGE_KEY)
        if (stored === "en" || stored === "pt-BR") return stored
    } catch {}
    return navigator.language.toLowerCase().startsWith("pt") ? "pt-BR" : "en"
}

type Ctx = { lang: Lang; setLang: (lang: Lang) => void; c: Content }
const LangContext = createContext<Ctx | null>(null)

export function LangProvider({ children }: { children: ReactNode }) {
    const [lang, setCurrent] = useState<Lang>(detect)
    const value = useMemo<Ctx>(() => {
        const setLang = (next: Lang) => {
            setCurrent(next)
            try {
                localStorage.setItem(STORAGE_KEY, next)
            } catch {}
        }
        return { lang, setLang, c: dictionaries[lang] }
    }, [lang])

    // html lang, título e descrição acompanham o idioma
    useEffect(() => {
        const { meta } = dictionaries[lang]
        document.documentElement.lang = lang
        document.title = meta.title
        document.querySelector('meta[name="description"]')?.setAttribute("content", meta.description)
        document.querySelector('meta[property="og:title"]')?.setAttribute("content", meta.title)
    }, [lang])

    return <LangContext.Provider value={value}>{children}</LangContext.Provider>
}

export function useLang(): Ctx {
    const ctx = useContext(LangContext)
    if (!ctx) throw new Error("useLang fora do LangProvider")
    return ctx
}

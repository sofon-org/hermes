// i18next: inglês é o padrão, pt-BR opcional. Idioma vem do localStorage (escolha do usuário) e, sem ele, do navegador.
// Os JSON de `src/locales/<idioma>/<namespace>.json` são registrados sozinhos: arquivo novo vira namespace novo.
import i18n from "i18next"
import LanguageDetector from "i18next-browser-languagedetector"
import { initReactI18next } from "react-i18next"

export const LANGUAGES = ["en", "pt-BR"] as const
export type Language = (typeof LANGUAGES)[number]
export const LANGUAGE_STORAGE_KEY = "hermes.language"
export const DEFAULT_NS = "common"

const files = import.meta.glob<Record<string, unknown>>("../locales/*/*.json", { eager: true, import: "default" })

const resources: Record<string, Record<string, Record<string, unknown>>> = {}
for (const [path, content] of Object.entries(files)) {
    const [, lang, ns] = /\/locales\/([^/]+)\/([^/]+)\.json$/.exec(path) ?? []
    if (!lang || !ns) continue
    resources[lang] ??= {}
    resources[lang][ns] = content
}

// qualquer variante de português (pt, pt-PT) cai em pt-BR, o resto em inglês
const toSupported = (detected: string): Language => (detected.toLowerCase().startsWith("pt") ? "pt-BR" : "en")

void i18n
    .use(LanguageDetector)
    .use(initReactI18next)
    .init({
        resources,
        supportedLngs: [...LANGUAGES],
        fallbackLng: "en",
        defaultNS: DEFAULT_NS,
        ns: Object.keys(resources.en ?? {}),
        interpolation: { escapeValue: false },
        returnNull: false,
        detection: {
            order: ["localStorage", "navigator"],
            lookupLocalStorage: LANGUAGE_STORAGE_KEY,
            caches: ["localStorage"],
            convertDetectedLanguage: toSupported,
        },
    })

const syncHtmlLang = (lang: string) => {
    document.documentElement.lang = lang
}
syncHtmlLang(i18n.language)
i18n.on("languageChanged", syncHtmlLang)

export default i18n

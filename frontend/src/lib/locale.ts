// Idioma ativo para formatadores fora de componente (Intl, toLocaleString). A troca de idioma remonta a árvore
// (ver LanguageBoundary), então quem lê `currentLocale()` na renderização sempre vê o valor certo.
import i18n from "@/lib/i18n"

// Intl quer a tag BCP 47 completa: inglês usa en-US, português pt-BR.
export const currentLocale = () => (i18n.language === "pt-BR" ? "pt-BR" : "en-US")

export const formatNumber = (value: number, options?: Intl.NumberFormatOptions) =>
    value.toLocaleString(currentLocale(), options)

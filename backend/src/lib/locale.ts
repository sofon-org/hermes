// Idioma do conteúdo gerado pelo servidor (relatórios exportados). Vem do cabeçalho Accept-Language que o painel manda;
// inglês é o padrão, qualquer variante de português vira pt-BR.
export type Locale = 'en' | 'pt-BR'

export const resolveLocale = (header: string | string[] | undefined): Locale => {
    const first = (Array.isArray(header) ? header[0] : header)?.split(',')[0]?.trim().toLowerCase() ?? ''
    return first.startsWith('pt') ? 'pt-BR' : 'en'
}

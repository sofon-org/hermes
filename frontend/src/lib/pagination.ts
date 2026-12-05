// Envelope de lista paginada do backend ({ records, total, limit, page }) e utilitário de páginas.
export type Paginated<T> = { records: T[]; total: number; limit: number; page: number }

export type PageQuery = { page?: number; limit?: number; search?: string }

export const pageCount = ({ total, limit }: { total: number; limit: number }) => Math.max(1, Math.ceil(total / limit))

// Fatia uma lista já carregada: a página pedida é limitada ao intervalo válido (lista que encolheu volta para a última).
export const slicePage = <T>(items: T[], page: number, limit: number) => {
    const pages = pageCount({ total: items.length, limit })
    const current = Math.min(Math.max(1, page), pages)
    return { current, pages, visible: items.slice((current - 1) * limit, current * limit) }
}

// Próxima página de uma lista infinita enquanto o carregado não cobre o total (página vazia encerra, evita laço se o total mudar).
export const nextPageParam = <T>(last: Paginated<T>, all: Paginated<T>[]) => {
    const loaded = all.reduce((sum, page) => sum + page.records.length, 0)
    return last.records.length > 0 && loaded < last.total ? last.page + 1 : undefined
}

// Junta as páginas sem repetir (registro novo empurra o resto entre páginas), na ordem em que chegaram.
export const flattenPages = <T extends { id: string }>(pages: Paginated<T>[] | undefined) => {
    const seen = new Set<string>()
    return (pages ?? []).flatMap((page) => page.records).filter((item) => !seen.has(item.id) && seen.add(item.id))
}

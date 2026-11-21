// Helper de paginação offset-based: roda a query de registros e a de count() em paralelo e monta o
// envelope { records, total, limit, page } (ver "Paginação" no CLAUDE.md), evita repetir esse bloco em todo service paginado.
interface PageQuery {
    page: number
    limit: number
}

interface PaginationParams {
    take: number
    page: number
}

// Janela da página pedida: o limite e o offset para a query e o número da página para o envelope (uma conta só).
export const pageWindow = ({ page, limit }: PageQuery) => ({ take: limit, skip: (page - 1) * limit, page })

// Fatia de uma lista já em memória (dado vindo do Redis, não do banco).
export const sliceWindow = <T>(items: T[], query: PageQuery) => {
    const { skip, take } = pageWindow(query)
    return items.slice(skip, skip + take)
}

export const paginate = async <T>(
    recordsQuery: Promise<T[]>,
    totalQuery: Promise<{ total: number }[]>,
    { take, page }: PaginationParams,
) => {
    const [records, totalRows] = await Promise.all([recordsQuery, totalQuery])
    return {
        records,
        total: totalRows[0]?.total ?? 0,
        limit: take,
        page,
    }
}

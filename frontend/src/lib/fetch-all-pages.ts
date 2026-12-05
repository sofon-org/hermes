// Carrega todas as páginas de uma listagem paginada (para selects e pickers); o backend limita `limit` a 100.
import { api } from "@/lib/api"
import type { Paginated } from "@/lib/pagination"

export const fetchAllPages = async <T>(path: string): Promise<T[]> => {
    const records: T[] = []
    for (let page = 1; ; page++) {
        const { data } = await api.get<Paginated<T>>(path, { params: { page, limit: 100 } })
        records.push(...data.records)
        if (data.records.length === 0 || records.length >= data.total) return records
    }
}

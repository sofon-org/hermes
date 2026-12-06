// Empresas que mais chamaram no período (top 5), para o gráfico de barras do painel. Só super_admin (a API responde 403 aos demais).
import { keepPreviousData, useQuery } from "@tanstack/react-query"
import { api } from "@/lib/api"
import type { ApiGet } from "@/lib/api-schema"

export type CdrTopTenants = ApiGet<"/api/v1/cdrs/top-tenants">
export type TopTenant = CdrTopTenants["tenants"][number]

// Mesma regra do `useCdrTimeseries`: `params` roda na hora da requisição e `key` identifica a janela, senão o `new Date()`
// novo a cada render mudaria a chave e a tela buscaria sem parar.
export function useCdrTopTenants(
    params: () => Record<string, unknown>,
    options: { key: unknown; refetchInterval?: number },
) {
    const { data, isLoading: loading } = useQuery({
        queryKey: ["cdrs", "top-tenants", options.key],
        queryFn: async () => (await api.get<CdrTopTenants>("/cdrs/top-tenants", { params: params() })).data.tenants,
        placeholderData: keepPreviousData,
        refetchInterval: options.refetchInterval,
    })
    return { tenants: data ?? null, loading }
}

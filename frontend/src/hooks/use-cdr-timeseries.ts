// Série de chamadas atendidas e com falha por hora ou dia, para o gráfico (mesmos filtros da listagem de CDR).
import { keepPreviousData, useQuery } from "@tanstack/react-query"
import { api } from "@/lib/api"
import type { ApiGet } from "@/lib/api-schema"

export type CdrTimeseries = ApiGet<"/api/v1/cdrs/timeseries">

type Params = Record<string, unknown>

// `params` pode ser uma função (ex: janela relativa a "agora"): ela roda na hora da requisição e a chave da query é o
// `key`, senão o `new Date()` novo a cada render mudaria a chave e a tela buscaria sem parar.
export function useCdrTimeseries(
    params: Params | (() => Params) | null,
    options: { key?: unknown; refetchInterval?: number } = {},
) {
    const { key = params, refetchInterval } = options
    const { data, isLoading: loading } = useQuery({
        queryKey: ["cdrs", "timeseries", key],
        queryFn: async () =>
            (
                await api.get<CdrTimeseries>("/cdrs/timeseries", {
                    params: typeof params === "function" ? params() : params,
                })
            ).data,
        enabled: params !== null,
        placeholderData: keepPreviousData,
        refetchInterval,
    })
    return { series: data ?? null, loading }
}

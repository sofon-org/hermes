// Configurações globais do servidor (GET /system/settings): domínio SIP base e plano de rotas padrão, definidos no primeiro acesso.
import { useQuery } from "@tanstack/react-query"
import { api } from "@/lib/api"
import type { ApiGet } from "@/lib/api-schema"

export type SystemSettings = ApiGet<"/api/v1/system/settings">["settings"]

export function useSystemSettings() {
    const { data } = useQuery({
        queryKey: ["system", "settings"],
        queryFn: async () => (await api.get<{ settings: SystemSettings }>("/system/settings")).data.settings,
        staleTime: 5 * 60_000,
    })
    return { sipBaseDomain: data?.sipBaseDomain ?? null, defaultRoutePlanId: data?.defaultRoutePlanId ?? null }
}

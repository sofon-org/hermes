// Versão instalada e aviso de versão nova (GET /system/version, só super_admin). A API guarda a consulta ao GitHub em cache.
import { useQuery } from "@tanstack/react-query"
import { api } from "@/lib/api"
import type { ApiGet } from "@/lib/api-schema"

export type SystemVersion = ApiGet<"/api/v1/system/version">["version"]

export function useSystemVersion(enabled: boolean) {
    const { data } = useQuery({
        queryKey: ["system", "version"],
        queryFn: async () => (await api.get<{ version: SystemVersion }>("/system/version")).data.version,
        enabled,
        staleTime: 30 * 60_000,
    })
    return data ?? null
}

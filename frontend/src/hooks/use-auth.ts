// Sessão do usuário: GET /auth/me restaura a sessão (e dá o guard de rota), login e logout atualizam o cache.
import { type QueryClient, queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { z } from "zod"
import { api } from "@/lib/api"
import { apiError, apiStatus } from "@/lib/api-error"
import i18n from "@/lib/i18n"
import { DEFAULT_TIME_ZONE } from "@/lib/time-zone"

export type Role = "user" | "admin" | "super_admin"
export type AuthUser = {
    id: string
    email: string
    name: string
    role: Role
    tenantId: string | null
    // dono do sistema (o super_admin do primeiro acesso)
    isOwner: boolean
    tenantTimezone: string | null
}

// Espelha login.schema de backend/src/modules/auth/schemas
export const loginSchema = z.object({
    email: z.string().trim().min(1, "auth:validation.emailRequired"),
    password: z.string().min(1, "auth:validation.passwordRequired"),
})
export type LoginForm = z.infer<typeof loginSchema>

const fetchMe = async (renew: boolean) =>
    (await api.get<{ user: AuthUser }>("/auth/me", { silent401: true, skipRefresh: !renew })).data.user

export const meQueryOptions = queryOptions({
    queryKey: ["me"],
    queryFn: () => fetchMe(true),
    staleTime: 60_000,
    // 401 é resposta (sem sessão). Rede caída ou API reiniciando tenta de novo: 1, 2, 4 e 8 s
    retry: (failures, err) => apiStatus(err) !== 401 && failures < 4,
    meta: { suppressErrorToast: true },
})

// Sessão para os guards de rota: só 401 vira "sem sessão" (null). Qualquer outra falha sobe como erro (tela de erro
// com "Tentar de novo"), nunca manda para o login: os cookies continuam válidos e a API só estava fora.
export const loadSession = (queryClient: QueryClient, { renew = true } = {}) =>
    queryClient
        .ensureQueryData(renew ? meQueryOptions : { ...meQueryOptions, queryFn: () => fetchMe(false) })
        .catch((err: unknown) => {
            if (apiStatus(err) === 401) return null
            throw err
        })

export function useAuth() {
    const qc = useQueryClient()
    const { data: user, isLoading: loading } = useQuery(meQueryOptions)

    const loginMutation = useMutation({
        mutationFn: async (form: LoginForm) =>
            (await api.post<{ user: AuthUser }>("/auth/login", form, { skipRefresh: true })).data.user,
        onSuccess: (logged) => qc.setQueryData(meQueryOptions.queryKey, logged),
    })

    const login = async (form: LoginForm) => {
        try {
            await loginMutation.mutateAsync(form)
            return true
        } catch (err) {
            toast.error(apiError(err, i18n.t("auth:login.error")))
            return false
        }
    }

    const logout = async () => {
        await api.post("/auth/logout", undefined, { skipRefresh: true }).catch(() => undefined)
        qc.clear()
    }

    return {
        user,
        role: user?.role,
        isSuperAdmin: user?.role === "super_admin",
        isTenantAdmin: user?.role === "admin",
        tenantId: user?.tenantId ?? null,
        // fuso da empresa do usuário; a equipe do provedor usa o padrão (São Paulo)
        timeZone: user?.tenantTimezone ?? DEFAULT_TIME_ZONE,
        loading,
        login,
        loggingIn: loginMutation.isPending,
        logout,
    }
}

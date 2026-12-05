// Rotas de saída de um plano: tipo do contrato OpenAPI, schema do formulário, payloads e CRUD (a API não pagina).
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { z } from "zod"
import { api } from "@/lib/api"
import { apiStatus } from "@/lib/api-error"
import type { ApiGet } from "@/lib/api-schema"
import { runWithToast } from "@/lib/mutation-toast"

export type OutboundRoute = ApiGet<"/api/v1/route-plans/{routePlanId}/routes/">["routes"][number]

// Espelha createOutboundRouteSchema de backend/src/modules/route-plans/schemas/route-plan.schema.ts. O prefixo (prefixSchema)
// aceita vazio, que casa com qualquer número. Prioridade e prefixo entram como texto no formulário.
export const outboundRouteFormSchema = z.object({
    name: z.string().trim().min(1, "Informe o nome").max(255, "Máximo de 255 caracteres"),
    prefix: z
        .string()
        .trim()
        .regex(/^\d{0,32}$/, "Só dígitos, até 32 (E.164 sem +)"),
    trunkGroupId: z.string().min(1, "Escolha o grupo de tronco"),
    priority: z
        .string()
        .trim()
        .regex(/^\d+$/, "Informe a prioridade")
        .refine((value) => Number(value) <= 1000, "Prioridade de 0 a 1000"),
})
export type OutboundRouteForm = z.infer<typeof outboundRouteFormSchema>

export const toOutboundRoutePayload = (form: OutboundRouteForm) => ({
    name: form.name,
    prefix: form.prefix,
    trunkGroupId: form.trunkGroupId,
    priority: Number(form.priority),
})

export const outboundRouteToForm = (route: OutboundRoute | null): OutboundRouteForm => ({
    name: route?.name ?? "",
    prefix: route?.prefix ?? "",
    trunkGroupId: route?.trunkGroupId ?? "",
    priority: String(route?.priority ?? 0),
})

export function useOutboundRoutes(planId: string) {
    const qc = useQueryClient()
    const queryKey = ["route-plans", "routes", planId]

    const { data, isLoading: loading } = useQuery({
        queryKey,
        queryFn: async () => (await api.get<{ routes: OutboundRoute[] }>(`/route-plans/${planId}/routes`)).data.routes,
    })

    const invalidate = () => qc.invalidateQueries({ queryKey })
    const refreshOnNotFound = (err: unknown) => {
        if (apiStatus(err) === 404) void invalidate()
    }

    const createMutation = useMutation({
        mutationFn: async (payload: ReturnType<typeof toOutboundRoutePayload>) =>
            (await api.post<{ route: OutboundRoute }>(`/route-plans/${planId}/routes`, payload)).data.route,
        onSuccess: invalidate,
    })
    const updateMutation = useMutation({
        mutationFn: async ({ id, payload }: { id: string; payload: ReturnType<typeof toOutboundRoutePayload> }) =>
            (await api.patch<{ route: OutboundRoute }>(`/route-plans/${planId}/routes/${id}`, payload)).data.route,
        onSuccess: invalidate,
    })
    const deleteMutation = useMutation({
        mutationFn: async (id: string) => api.delete(`/route-plans/${planId}/routes/${id}`),
        onSuccess: invalidate,
    })

    const createRoute = async (form: OutboundRouteForm) =>
        (await runWithToast({ loading: "Criando rota...", success: "Rota criada", error: "Erro ao criar rota" }, () =>
            createMutation.mutateAsync(toOutboundRoutePayload(form)),
        )) !== null

    const updateRoute = async (id: string, form: OutboundRouteForm) =>
        (await runWithToast(
            { loading: "Salvando rota...", success: "Rota atualizada", error: "Erro ao atualizar rota" },
            () => updateMutation.mutateAsync({ id, payload: toOutboundRoutePayload(form) }),
            refreshOnNotFound,
        )) !== null

    const deleteRoute = async (id: string) =>
        (await runWithToast(
            { loading: "Apagando rota...", success: "Rota apagada", error: "Erro ao apagar rota" },
            () => deleteMutation.mutateAsync(id),
            refreshOnNotFound,
        )) !== null

    return { routes: data ?? [], loading, createRoute, updateRoute, deleteRoute }
}

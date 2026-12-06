// Rotas de saída de um plano: tipo do contrato OpenAPI, schema do formulário, payloads e CRUD (a API não pagina).
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { z } from "zod"
import { api } from "@/lib/api"
import { apiStatus } from "@/lib/api-error"
import type { ApiGet } from "@/lib/api-schema"
import i18n from "@/lib/i18n"
import { runWithToast } from "@/lib/mutation-toast"

export type OutboundRoute = ApiGet<"/api/v1/route-plans/{routePlanId}/routes/">["routes"][number]

// Espelha createOutboundRouteSchema de backend/src/modules/route-plans/schemas/route-plan.schema.ts. O prefixo (prefixSchema)
// aceita vazio, que casa com qualquer número. Prioridade e prefixo entram como texto no formulário.
export const outboundRouteFormSchema = z.object({
    name: z.string().trim().min(1, "routePlans:validation.nameRequired").max(255, "routePlans:validation.max255"),
    prefix: z
        .string()
        .trim()
        .regex(/^\d{0,32}$/, "routePlans:validation.prefix"),
    trunkGroupId: z.string().min(1, "routePlans:validation.groupRequired"),
    priority: z
        .string()
        .trim()
        .regex(/^\d+$/, "routePlans:validation.priorityRequired")
        .refine((value) => Number(value) <= 1000, "routePlans:validation.priorityRange"),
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
        (await runWithToast(
            {
                loading: i18n.t("routePlans:toast.routeCreating"),
                success: i18n.t("routePlans:toast.routeCreated"),
                error: i18n.t("routePlans:toast.routeCreateError"),
            },
            () => createMutation.mutateAsync(toOutboundRoutePayload(form)),
        )) !== null

    const updateRoute = async (id: string, form: OutboundRouteForm) =>
        (await runWithToast(
            {
                loading: i18n.t("routePlans:toast.routeSaving"),
                success: i18n.t("routePlans:toast.routeUpdated"),
                error: i18n.t("routePlans:toast.routeUpdateError"),
            },
            () => updateMutation.mutateAsync({ id, payload: toOutboundRoutePayload(form) }),
            refreshOnNotFound,
        )) !== null

    const deleteRoute = async (id: string) =>
        (await runWithToast(
            {
                loading: i18n.t("routePlans:toast.routeDeleting"),
                success: i18n.t("routePlans:toast.routeDeleted"),
                error: i18n.t("routePlans:toast.routeDeleteError"),
            },
            () => deleteMutation.mutateAsync(id),
            refreshOnNotFound,
        )) !== null

    return { routes: data ?? [], loading, createRoute, updateRoute, deleteRoute }
}

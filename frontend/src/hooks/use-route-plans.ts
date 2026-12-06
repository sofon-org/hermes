// Recurso de planos de rota: tipo do contrato OpenAPI, schema do formulário (só o nome) e CRUD paginado com busca.
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { z } from "zod"
import { useDebouncedValue } from "@/hooks/use-debounced-value"
import { api } from "@/lib/api"
import { apiStatus } from "@/lib/api-error"
import type { ApiGet } from "@/lib/api-schema"
import i18n from "@/lib/i18n"
import { runWithToast } from "@/lib/mutation-toast"
import type { Paginated } from "@/lib/pagination"

export type RoutePlan = ApiGet<"/api/v1/route-plans/">["records"][number]

// Espelha createRoutePlanSchema (e updateRoutePlanSchema, igual) de backend/src/modules/route-plans/schemas/route-plan.schema.ts.
export const routePlanFormSchema = z.object({
    name: z.string().trim().min(1, "routePlans:validation.nameRequired").max(100, "routePlans:validation.max100"),
})
export type RoutePlanForm = z.infer<typeof routePlanFormSchema>

export const routePlanToForm = (plan: RoutePlan | null): RoutePlanForm => ({ name: plan?.name ?? "" })

const PAGE_SIZE = 20

// Plano isolado, para o título da tela de detalhe.
export function useRoutePlan(id: string) {
    const { data, isLoading, error } = useQuery({
        queryKey: ["route-plans", "detail", id],
        queryFn: async () => (await api.get<{ routePlan: RoutePlan }>(`/route-plans/${id}`)).data.routePlan,
    })
    return { plan: data ?? null, loading: isLoading, notFound: apiStatus(error) === 404 }
}

export function useRoutePlans() {
    const qc = useQueryClient()
    const [page, setPage] = useState(1)
    const [search, setSearchState] = useState("")
    const debouncedSearch = useDebouncedValue(search.trim())

    const params = { page, limit: PAGE_SIZE, search: debouncedSearch || undefined }

    const { data, isLoading: loading } = useQuery({
        queryKey: ["route-plans", "list", params],
        queryFn: async () => (await api.get<Paginated<RoutePlan>>("/route-plans", { params })).data,
        placeholderData: keepPreviousData,
    })

    const invalidate = () => qc.invalidateQueries({ queryKey: ["route-plans"] })
    const refreshOnNotFound = (err: unknown) => {
        if (apiStatus(err) === 404) void invalidate()
    }

    const createMutation = useMutation({
        mutationFn: async (payload: RoutePlanForm) =>
            (await api.post<{ routePlan: RoutePlan }>("/route-plans", payload)).data.routePlan,
        onSuccess: invalidate,
    })
    const updateMutation = useMutation({
        mutationFn: async ({ id, payload }: { id: string; payload: RoutePlanForm }) =>
            (await api.patch<{ routePlan: RoutePlan }>(`/route-plans/${id}`, payload)).data.routePlan,
        onSuccess: invalidate,
    })
    const deleteMutation = useMutation({
        mutationFn: async (id: string) => api.delete(`/route-plans/${id}`),
        onSuccess: invalidate,
    })

    const createPlan = async (form: RoutePlanForm) =>
        (await runWithToast(
            {
                loading: i18n.t("routePlans:toast.creating"),
                success: i18n.t("routePlans:toast.created"),
                error: i18n.t("routePlans:toast.createError"),
            },
            () => createMutation.mutateAsync({ name: form.name }),
        )) !== null

    const updatePlan = async (id: string, form: RoutePlanForm) =>
        (await runWithToast(
            {
                loading: i18n.t("routePlans:toast.saving"),
                success: i18n.t("routePlans:toast.updated"),
                error: i18n.t("routePlans:toast.updateError"),
            },
            () => updateMutation.mutateAsync({ id, payload: { name: form.name } }),
            refreshOnNotFound,
        )) !== null

    // Plano em uso por tenant: o backend responde 409 e a mensagem dele vai no toast.
    const deletePlan = async (id: string) => {
        const ok =
            (await runWithToast(
                {
                    loading: i18n.t("routePlans:toast.deleting"),
                    success: i18n.t("routePlans:toast.deleted"),
                    error: i18n.t("routePlans:toast.deleteError"),
                },
                () => deleteMutation.mutateAsync(id),
                refreshOnNotFound,
            )) !== null
        if (ok && page > 1 && data?.records.length === 1) setPage(page - 1)
        return ok
    }

    const setSearch = (value: string) => {
        setSearchState(value)
        setPage(1)
    }

    return {
        plans: data?.records ?? [],
        total: data?.total ?? 0,
        limit: data?.limit ?? PAGE_SIZE,
        page,
        setPage,
        loading,
        search,
        setSearch,
        hasFilters: search !== "",
        createPlan,
        updatePlan,
        deletePlan,
    }
}

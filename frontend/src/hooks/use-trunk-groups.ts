// Recurso de grupos de tronco: tipo do contrato OpenAPI, schema do formulário e CRUD paginado com busca.
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { z } from "zod"
import { useDebouncedValue } from "@/hooks/use-debounced-value"
import type { Trunk } from "@/hooks/use-trunks"
import { api } from "@/lib/api"
import { apiStatus } from "@/lib/api-error"
import type { ApiBody, ApiGet, ApiRes } from "@/lib/api-schema"
import { fetchAllPages } from "@/lib/fetch-all-pages"
import i18n from "@/lib/i18n"
import { runWithToast } from "@/lib/mutation-toast"
import type { Paginated } from "@/lib/pagination"

export type TrunkGroup = ApiGet<"/api/v1/trunk-groups/">["records"][number]

// Espelha createTrunkGroupSchema de backend/src/modules/trunk-groups/schemas/trunk-group.schema.ts. A ordem de
// `trunkIds` é a ordem de failover e o PATCH substitui a lista inteira.
export const trunkGroupOrderings = ["manual", "lowest_cost", "random"] as const
export const trunkGroupOrderingLabels = () =>
    Object.fromEntries(trunkGroupOrderings.map((key) => [key, i18n.t(`trunkGroups:ordering.${key}`)])) as Record<
        (typeof trunkGroupOrderings)[number],
        string
    >

export const trunkGroupFormSchema = z.object({
    name: z.string().trim().min(1, "trunkGroups:validation.nameRequired").max(100, "trunkGroups:validation.max100"),
    trunkIds: z
        .array(z.string())
        .min(1, "trunkGroups:validation.trunksMin")
        .max(20, "trunkGroups:validation.trunksMax")
        .refine((ids) => new Set(ids).size === ids.length, "trunkGroups:validation.trunksDuplicate"),
    ordering: z.enum(trunkGroupOrderings),
})
export type TrunkGroupForm = z.infer<typeof trunkGroupFormSchema>

// O formulário sempre manda os três campos: o PATCH do backend não tem default para `ordering`, então enviar o valor
// atual não muda nada e enviar o novo troca a ordenação.
export const toTrunkGroupPayload = (form: TrunkGroupForm) => ({
    name: form.name,
    trunkIds: form.trunkIds,
    ordering: form.ordering,
})

export const trunkGroupToForm = (group: TrunkGroup | null): TrunkGroupForm => ({
    name: group?.name ?? "",
    trunkIds: group ? [...group.trunks].sort((a, b) => a.position - b.position).map((trunk) => trunk.id) : [],
    ordering: group?.ordering ?? "manual",
})

// Troca o item de lugar com o vizinho; fora dos limites devolve a lista como está.
export const moveItem = <T>(items: T[], index: number, delta: -1 | 1): T[] => {
    const target = index + delta
    if (index < 0 || index >= items.length || target < 0 || target >= items.length) return items
    const next = [...items]
    ;[next[index], next[target]] = [next[target] as T, next[index] as T]
    return next
}

const PAGE_SIZE = 20

// Todos os troncos (para escolher no grupo), percorrendo as páginas.
export function useAllTrunks() {
    const { data, isLoading } = useQuery({
        queryKey: ["trunks", "all"],
        queryFn: () => fetchAllPages<Trunk>("/trunks"),
    })
    return { trunks: data ?? [], loading: isLoading }
}

// Todos os grupos (para o select de grupo na rota), percorrendo as páginas.
export function useAllTrunkGroups() {
    const { data, isLoading } = useQuery({
        queryKey: ["trunk-groups", "all"],
        queryFn: () => fetchAllPages<TrunkGroup>("/trunk-groups"),
    })
    return { groups: data ?? [], loading: isLoading }
}

// Cria um grupo e devolve o criado (ou null se falhou), para quem precisa selecioná-lo em seguida. A lista já vem atualizada.
export function useCreateTrunkGroup() {
    const qc = useQueryClient()
    const mutation = useMutation({
        mutationFn: async (form: TrunkGroupForm) =>
            (
                await api.post<ApiRes<"/api/v1/trunk-groups/", "post", 201>>(
                    "/trunk-groups",
                    toTrunkGroupPayload(form) satisfies ApiBody<"/api/v1/trunk-groups/", "post">,
                )
            ).data.trunkGroup,
        onSuccess: () => qc.invalidateQueries({ queryKey: ["trunk-groups"] }),
    })
    return (form: TrunkGroupForm) =>
        runWithToast(
            {
                loading: i18n.t("trunkGroups:toast.creating"),
                success: i18n.t("trunkGroups:toast.created"),
                error: i18n.t("trunkGroups:toast.createError"),
            },
            () => mutation.mutateAsync(form),
        )
}

export function useTrunkGroups() {
    const qc = useQueryClient()
    const [page, setPage] = useState(1)
    const [search, setSearchState] = useState("")
    const debouncedSearch = useDebouncedValue(search.trim())

    const params = { page, limit: PAGE_SIZE, search: debouncedSearch || undefined }

    const { data, isLoading: loading } = useQuery({
        queryKey: ["trunk-groups", params],
        queryFn: async () => (await api.get<Paginated<TrunkGroup>>("/trunk-groups", { params })).data,
        placeholderData: keepPreviousData,
    })

    const invalidate = () => qc.invalidateQueries({ queryKey: ["trunk-groups"] })
    const refreshOnNotFound = (err: unknown) => {
        if (apiStatus(err) === 404) void invalidate()
    }

    const createMutation = useMutation({
        mutationFn: async (payload: ReturnType<typeof toTrunkGroupPayload>) =>
            (await api.post<{ trunkGroup: TrunkGroup }>("/trunk-groups", payload)).data.trunkGroup,
        onSuccess: invalidate,
    })
    const updateMutation = useMutation({
        mutationFn: async ({ id, payload }: { id: string; payload: ReturnType<typeof toTrunkGroupPayload> }) =>
            (await api.patch<{ trunkGroup: TrunkGroup }>(`/trunk-groups/${id}`, payload)).data.trunkGroup,
        onSuccess: invalidate,
    })
    const deleteMutation = useMutation({
        mutationFn: async (id: string) => api.delete(`/trunk-groups/${id}`),
        onSuccess: invalidate,
    })

    const createGroup = async (form: TrunkGroupForm) =>
        (await runWithToast(
            {
                loading: i18n.t("trunkGroups:toast.creating"),
                success: i18n.t("trunkGroups:toast.created"),
                error: i18n.t("trunkGroups:toast.createError"),
            },
            () => createMutation.mutateAsync(toTrunkGroupPayload(form)),
        )) !== null

    const updateGroup = async (id: string, form: TrunkGroupForm) =>
        (await runWithToast(
            {
                loading: i18n.t("trunkGroups:toast.saving"),
                success: i18n.t("trunkGroups:toast.updated"),
                error: i18n.t("trunkGroups:toast.updateError"),
            },
            () => updateMutation.mutateAsync({ id, payload: toTrunkGroupPayload(form) }),
            refreshOnNotFound,
        )) !== null

    // Em uso por rota: o backend responde 409 e a mensagem dele vai no toast.
    const deleteGroup = async (id: string) => {
        const ok =
            (await runWithToast(
                {
                    loading: i18n.t("trunkGroups:toast.deleting"),
                    success: i18n.t("trunkGroups:toast.deleted"),
                    error: i18n.t("trunkGroups:toast.deleteError"),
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
        groups: data?.records ?? [],
        total: data?.total ?? 0,
        limit: data?.limit ?? PAGE_SIZE,
        page,
        setPage,
        loading,
        search,
        setSearch,
        hasFilters: search !== "",
        createGroup,
        updateGroup,
        deleteGroup,
    }
}

// Destinos bloqueados: tipo do contrato OpenAPI, schema do formulário e criar/apagar. A API devolve a lista inteira, sem
// paginação nem busca, então a busca e a paginação são feitas aqui no cliente.
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { z } from "zod"
import { api } from "@/lib/api"
import { apiStatus } from "@/lib/api-error"
import type { ApiGet } from "@/lib/api-schema"
import i18n from "@/lib/i18n"
import { runWithToast } from "@/lib/mutation-toast"
import { slicePage } from "@/lib/pagination"

export type BlockedDestination = ApiGet<"/api/v1/blocked-destinations/">["blockedDestinations"][number]

// Espelha createBlockedDestinationSchema de backend/src/modules/blocked-destinations/schemas/blocked-destination.schema.ts.
export const blockedDestinationFormSchema = z.object({
    prefix: z
        .string()
        .trim()
        .regex(/^\d{1,32}$/, "blockedDestinations:validation.prefix"),
    description: z
        .string()
        .trim()
        .min(1, "blockedDestinations:validation.descriptionRequired")
        .max(255, "blockedDestinations:validation.max255"),
})
export type BlockedDestinationForm = z.infer<typeof blockedDestinationFormSchema>

export const emptyBlockedDestinationForm: BlockedDestinationForm = { prefix: "", description: "" }

// Busca por trecho do prefixo ou da descrição, sem diferenciar maiúsculas.
export const filterBlockedDestinations = (items: BlockedDestination[], search: string) => {
    const term = search.trim().toLowerCase()
    if (!term) return items
    return items.filter((item) => item.prefix.includes(term) || item.description.toLowerCase().includes(term))
}

const PAGE_SIZE = 20

export function useBlockedDestinations() {
    const qc = useQueryClient()
    const [page, setPage] = useState(1)
    const [search, setSearchState] = useState("")

    const { data, isLoading: loading } = useQuery({
        queryKey: ["blocked-destinations"],
        queryFn: async () =>
            (await api.get<{ blockedDestinations: BlockedDestination[] }>("/blocked-destinations")).data
                .blockedDestinations,
    })

    const invalidate = () => qc.invalidateQueries({ queryKey: ["blocked-destinations"] })

    const createMutation = useMutation({
        mutationFn: async (payload: BlockedDestinationForm) =>
            (await api.post<{ blockedDestination: BlockedDestination }>("/blocked-destinations", payload)).data
                .blockedDestination,
        onSuccess: invalidate,
    })
    const deleteMutation = useMutation({
        mutationFn: async (id: string) => api.delete(`/blocked-destinations/${id}`),
        onSuccess: invalidate,
    })

    const createDestination = async (form: BlockedDestinationForm) =>
        (await runWithToast(
            {
                loading: i18n.t("blockedDestinations:toast.blocking"),
                success: i18n.t("blockedDestinations:toast.blocked"),
                error: i18n.t("blockedDestinations:toast.blockError"),
            },
            () => createMutation.mutateAsync({ prefix: form.prefix, description: form.description }),
        )) !== null

    const deleteDestination = async (id: string) =>
        (await runWithToast(
            {
                loading: i18n.t("blockedDestinations:toast.unblocking"),
                success: i18n.t("blockedDestinations:toast.unblocked"),
                error: i18n.t("blockedDestinations:toast.unblockError"),
            },
            () => deleteMutation.mutateAsync(id),
            (err) => {
                if (apiStatus(err) === 404) void invalidate()
            },
        )) !== null

    const filtered = filterBlockedDestinations(data ?? [], search)
    const { current, visible } = slicePage(filtered, page, PAGE_SIZE)

    const setSearch = (value: string) => {
        setSearchState(value)
        setPage(1)
    }

    return {
        destinations: visible,
        total: filtered.length,
        limit: PAGE_SIZE,
        page: current,
        setPage,
        loading,
        search,
        setSearch,
        hasFilters: search !== "",
        createDestination,
        deleteDestination,
    }
}

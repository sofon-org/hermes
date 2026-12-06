// Recurso de troncos (operadoras): tipo do contrato OpenAPI, schema do formulário e CRUD com listagem paginada e filtros.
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

export type Trunk = ApiGet<"/api/v1/trunks/">["records"][number]

export const trunkAuthTypes = ["ip", "register"] as const
export const trunkTransports = ["udp", "tcp"] as const
export const trunkNumberFormats = ["e164", "e164_no_plus", "national"] as const
export const trunkStatuses = ["active", "inactive"] as const
export type TrunkStatus = (typeof trunkStatuses)[number]

export const trunkTransportLabels: Record<string, string> = { udp: "UDP", tcp: "TCP" }

// Rótulos são funções: o idioma muda em runtime, então a tradução acontece na hora do uso.
export const trunkAuthTypeLabels = () => ({
    ip: i18n.t("trunks:authType.ip"),
    register: i18n.t("trunks:authType.register"),
})
export const trunkNumberFormatLabels = () => ({
    e164: i18n.t("trunks:numberFormat.e164"),
    e164_no_plus: i18n.t("trunks:numberFormat.e164_no_plus"),
    national: i18n.t("trunks:numberFormat.national"),
})
export const trunkStatusLabels = () => ({
    active: i18n.t("trunks:status.active"),
    inactive: i18n.t("trunks:status.inactive"),
})
export const trunkStatusFilterLabels = (): Record<string, string> => ({
    all: i18n.t("trunks:status.all"),
    ...trunkStatusLabels(),
})

const isIp = (value: string) => z.ipv4().safeParse(value).success || z.ipv6().safeParse(value).success

// Espelha createTrunkSchema e updateTrunkSchema de backend/src/modules/trunks/schemas/trunk.schema.ts. A senha só é
// obrigatória na criação: na edição, vazia mantém o HA1 atual (o backend pede de novo se usuário ou realm mudarem).
export const trunkFormSchema = (creating: boolean) =>
    z
        .object({
            name: z.string().trim().min(1, "trunks:validation.nameRequired").max(100, "trunks:validation.max100"),
            authType: z.enum(trunkAuthTypes),
            host: z
                .string()
                .trim()
                .toLowerCase()
                .regex(/^[a-z0-9.:-]{1,255}$/, "trunks:validation.hostInvalid"),
            port: z
                .string()
                .trim()
                .regex(/^\d+$/, "trunks:validation.portRequired")
                .refine((value) => Number(value) >= 1 && Number(value) <= 65535, "trunks:validation.portRange"),
            transport: z.enum(trunkTransports),
            inboundAddress: z
                .string()
                .trim()
                .refine((value) => value === "" || isIp(value), "trunks:validation.ipInvalid"),
            numberFormat: z.enum(trunkNumberFormats),
            techPrefix: z
                .string()
                .trim()
                .regex(/^\d{0,16}$/, "trunks:validation.techPrefix"),
            username: z.string().trim().max(128, "trunks:validation.max128"),
            authRealm: z.string().trim().max(255, "trunks:validation.max255"),
            password: z.string().max(255, "trunks:validation.max255"),
            status: z.enum(trunkStatuses),
        })
        .superRefine((form, ctx) => {
            if (form.authType !== "register") return
            if (!form.username)
                ctx.addIssue({ code: "custom", path: ["username"], message: "trunks:validation.usernameRequired" })
            if (!form.authRealm)
                ctx.addIssue({ code: "custom", path: ["authRealm"], message: "trunks:validation.realmRequired" })
            if (creating && !form.password)
                ctx.addIssue({ code: "custom", path: ["password"], message: "trunks:validation.passwordRequired" })
        })
export type TrunkForm = z.infer<ReturnType<typeof trunkFormSchema>>

const basePayload = (form: TrunkForm) => {
    const register = form.authType === "register"
    return {
        name: form.name,
        authType: form.authType,
        host: form.host,
        port: Number(form.port),
        transport: form.transport,
        inboundAddress: form.inboundAddress || null,
        numberFormat: form.numberFormat,
        techPrefix: form.techPrefix,
        username: register ? form.username : null,
        authRealm: register ? form.authRealm : null,
    }
}

// A criação não envia status (o backend é estrito e cria como ativo).
export const toCreatePayload = (form: TrunkForm) => ({
    ...basePayload(form),
    password: form.authType === "register" ? form.password : null,
})
// Senha vazia na edição não é enviada: o backend mantém o HA1 atual.
export const toUpdatePayload = (form: TrunkForm) => ({
    ...basePayload(form),
    status: form.status,
    ...(form.authType === "register" && form.password ? { password: form.password } : {}),
})

export const trunkToForm = (trunk: Trunk | null): TrunkForm => ({
    name: trunk?.name ?? "",
    authType: trunk?.authType ?? "ip",
    host: trunk?.host ?? "",
    port: String(trunk?.port ?? 5060),
    transport: trunk?.transport ?? "udp",
    inboundAddress: trunk?.inboundAddress ?? "",
    numberFormat: trunk?.numberFormat ?? "e164",
    techPrefix: trunk?.techPrefix ?? "",
    username: trunk?.username ?? "",
    authRealm: trunk?.authRealm ?? "",
    password: "",
    status: trunk?.status ?? "active",
})

export type TrunkStatusFilter = TrunkStatus | "all"

const PAGE_SIZE = 20

export function useTrunks() {
    const qc = useQueryClient()
    const [page, setPage] = useState(1)
    const [search, setSearchState] = useState("")
    const [status, setStatusState] = useState<TrunkStatusFilter>("all")
    const debouncedSearch = useDebouncedValue(search.trim())

    const params = {
        page,
        limit: PAGE_SIZE,
        search: debouncedSearch || undefined,
        status: status === "all" ? undefined : status,
    }

    const { data, isLoading: loading } = useQuery({
        queryKey: ["trunks", params],
        queryFn: async () => (await api.get<Paginated<Trunk>>("/trunks", { params })).data,
        placeholderData: keepPreviousData,
    })

    const invalidate = () => qc.invalidateQueries({ queryKey: ["trunks"] })
    const refreshOnNotFound = (err: unknown) => {
        if (apiStatus(err) === 404) void invalidate()
    }

    const createMutation = useMutation({
        mutationFn: async (payload: ReturnType<typeof toCreatePayload>) =>
            (await api.post<{ trunk: Trunk }>("/trunks", payload)).data.trunk,
        onSuccess: invalidate,
    })
    const updateMutation = useMutation({
        mutationFn: async ({ id, payload }: { id: string; payload: Partial<ReturnType<typeof toUpdatePayload>> }) =>
            (await api.patch<{ trunk: Trunk }>(`/trunks/${id}`, payload)).data.trunk,
        onSuccess: invalidate,
    })
    const deleteMutation = useMutation({
        mutationFn: async (id: string) => api.delete(`/trunks/${id}`),
        onSuccess: invalidate,
    })

    const createTrunk = async (form: TrunkForm) =>
        (await runWithToast(
            {
                loading: i18n.t("trunks:toast.creating"),
                success: i18n.t("trunks:toast.created"),
                error: i18n.t("trunks:toast.createError"),
            },
            () => createMutation.mutateAsync(toCreatePayload(form)),
        )) !== null

    const updateTrunk = async (id: string, form: TrunkForm) =>
        (await runWithToast(
            {
                loading: i18n.t("trunks:toast.saving"),
                success: i18n.t("trunks:toast.updated"),
                error: i18n.t("trunks:toast.updateError"),
            },
            () => updateMutation.mutateAsync({ id, payload: toUpdatePayload(form) }),
            refreshOnNotFound,
        )) !== null

    const changeTrunkStatus = async (id: string, next: TrunkStatus) =>
        (await runWithToast(
            {
                loading: i18n.t("trunks:toast.statusUpdating"),
                success: i18n.t(next === "active" ? "trunks:toast.activated" : "trunks:toast.deactivated"),
                error: i18n.t("trunks:toast.statusError"),
            },
            () => updateMutation.mutateAsync({ id, payload: { status: next } }),
            refreshOnNotFound,
        )) !== null

    const deleteTrunk = async (id: string) => {
        const ok =
            (await runWithToast(
                {
                    loading: i18n.t("trunks:toast.deleting"),
                    success: i18n.t("trunks:toast.deleted"),
                    error: i18n.t("trunks:toast.deleteError"),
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
    const setStatus = (value: TrunkStatusFilter) => {
        setStatusState(value)
        setPage(1)
    }

    return {
        trunks: data?.records ?? [],
        total: data?.total ?? 0,
        limit: data?.limit ?? PAGE_SIZE,
        page,
        setPage,
        loading,
        search,
        setSearch,
        status,
        setStatus,
        hasFilters: search !== "" || status !== "all",
        createTrunk,
        updateTrunk,
        changeTrunkStatus,
        deleteTrunk,
    }
}

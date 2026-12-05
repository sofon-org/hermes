// Recurso de troncos (operadoras): tipo do contrato OpenAPI, schema do formulário e CRUD com listagem paginada e filtros.
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { z } from "zod"
import { useDebouncedValue } from "@/hooks/use-debounced-value"
import { api } from "@/lib/api"
import { apiStatus } from "@/lib/api-error"
import type { ApiGet } from "@/lib/api-schema"
import { runWithToast } from "@/lib/mutation-toast"
import type { Paginated } from "@/lib/pagination"

export type Trunk = ApiGet<"/api/v1/trunks/">["records"][number]

export const trunkAuthTypes = ["ip", "register"] as const
export const trunkTransports = ["udp", "tcp"] as const
export const trunkNumberFormats = ["e164", "e164_no_plus", "national"] as const
export const trunkStatuses = ["active", "inactive"] as const
export type TrunkStatus = (typeof trunkStatuses)[number]

export const trunkAuthTypeLabels: Record<string, string> = { ip: "Por IP", register: "REGISTER (usuário e senha)" }
export const trunkTransportLabels: Record<string, string> = { udp: "UDP", tcp: "TCP" }
export const trunkNumberFormatLabels: Record<string, string> = {
    e164: "E.164 com + (+5511...)",
    e164_no_plus: "E.164 sem + (5511...)",
    national: "Nacional, sem o 55 (11...)",
}
export const trunkStatusLabels: Record<string, string> = { active: "Ativo", inactive: "Inativo" }
export const trunkStatusFilterLabels: Record<string, string> = { all: "Todos os status", ...trunkStatusLabels }

const isIp = (value: string) => z.ipv4().safeParse(value).success || z.ipv6().safeParse(value).success

// Espelha createTrunkSchema e updateTrunkSchema de backend/src/modules/trunks/schemas/trunk.schema.ts. A senha só é
// obrigatória na criação: na edição, vazia mantém o HA1 atual (o backend pede de novo se usuário ou realm mudarem).
export const trunkFormSchema = (creating: boolean) =>
    z
        .object({
            name: z.string().trim().min(1, "Informe o nome").max(100, "Máximo de 100 caracteres"),
            authType: z.enum(trunkAuthTypes),
            host: z
                .string()
                .trim()
                .toLowerCase()
                .regex(/^[a-z0-9.:-]{1,255}$/, "Host inválido (IP ou hostname)"),
            port: z
                .string()
                .trim()
                .regex(/^\d+$/, "Informe a porta")
                .refine((value) => Number(value) >= 1 && Number(value) <= 65535, "Porta de 1 a 65535"),
            transport: z.enum(trunkTransports),
            inboundAddress: z
                .string()
                .trim()
                .refine((value) => value === "" || isIp(value), "IP inválido"),
            numberFormat: z.enum(trunkNumberFormats),
            techPrefix: z
                .string()
                .trim()
                .regex(/^\d{0,16}$/, "Só dígitos, até 16"),
            username: z.string().trim().max(128, "Máximo de 128 caracteres"),
            authRealm: z.string().trim().max(255, "Máximo de 255 caracteres"),
            password: z.string().max(255, "Máximo de 255 caracteres"),
            status: z.enum(trunkStatuses),
        })
        .superRefine((form, ctx) => {
            if (form.authType !== "register") return
            if (!form.username) ctx.addIssue({ code: "custom", path: ["username"], message: "Informe o usuário" })
            if (!form.authRealm) ctx.addIssue({ code: "custom", path: ["authRealm"], message: "Informe o realm" })
            if (creating && !form.password)
                ctx.addIssue({ code: "custom", path: ["password"], message: "Informe a senha" })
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
            { loading: "Criando tronco...", success: "Tronco criado", error: "Erro ao criar tronco" },
            () => createMutation.mutateAsync(toCreatePayload(form)),
        )) !== null

    const updateTrunk = async (id: string, form: TrunkForm) =>
        (await runWithToast(
            { loading: "Salvando tronco...", success: "Tronco atualizado", error: "Erro ao atualizar tronco" },
            () => updateMutation.mutateAsync({ id, payload: toUpdatePayload(form) }),
            refreshOnNotFound,
        )) !== null

    const changeTrunkStatus = async (id: string, next: TrunkStatus) =>
        (await runWithToast(
            {
                loading: "Atualizando status...",
                success: next === "active" ? "Tronco ativado" : "Tronco inativado",
                error: "Erro ao atualizar status",
            },
            () => updateMutation.mutateAsync({ id, payload: { status: next } }),
            refreshOnNotFound,
        )) !== null

    const deleteTrunk = async (id: string) => {
        const ok =
            (await runWithToast(
                { loading: "Apagando tronco...", success: "Tronco apagado", error: "Erro ao apagar tronco" },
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

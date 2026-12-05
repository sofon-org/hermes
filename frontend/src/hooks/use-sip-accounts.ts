// Recurso de contas SIP de um tenant: tipo do contrato, schema do formulário, CRUD, senha gerada e opções para selects.
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { z } from "zod"
import { useDebouncedValue } from "@/hooks/use-debounced-value"
import { api } from "@/lib/api"
import { apiStatus } from "@/lib/api-error"
import type { ApiGet } from "@/lib/api-schema"
import { internalNoteField, notePayload, noteToForm } from "@/lib/internal-note"
import { runWithToast } from "@/lib/mutation-toast"
import type { Paginated } from "@/lib/pagination"

export type SipAccount = ApiGet<"/api/v1/tenants/{tenantId}/sip-accounts/">["records"][number]
export type GeneratedSecret = { title: string; account: string; password: string }

export const sipAuthTypes = ["digest", "ip"] as const
export const sipAuthTypeLabels: Record<string, string> = { digest: "Usuário e senha (digest)", ip: "Por IP" }
export const sipStatuses = ["active", "blocked"] as const
export type SipStatus = (typeof sipStatuses)[number]
export type SipStatusFilter = SipStatus | "all"
export const sipStatusLabels: Record<string, string> = { active: "Ativa", blocked: "Bloqueada" }
export const sipStatusFilterLabels: Record<string, string> = { all: "Todos os status", ...sipStatusLabels }

// Valor do select para "sem plano" e "sem DID": o Select não aceita string vazia como opção.
export const NONE = "none"

const isIp = (value: string) => z.ipv4().safeParse(value).success || z.ipv6().safeParse(value).success
export const parseAddresses = (raw: string) => raw.split(/[\s,;]+/).filter(Boolean)

const optionalChannels = z
    .string()
    .trim()
    .regex(/^\d*$/, "Só dígitos")
    .refine((value) => value === "" || Number(value) <= 10000, "Máximo de 10000")

export const sipUsernameSchema = z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9._-]{2,64}$/, "Usuário inválido (2 a 64: letras, dígitos, ponto, hífen, sublinhado)")
export const sipAreaCodeSchema = z
    .string()
    .trim()
    .regex(/^[1-9]\d$/, "DDD inválido (2 dígitos, ex: 11)")

// Espelha createSipAccountSchema e updateSipAccountSchema de backend/src/modules/sip-accounts/schemas/sip-account.schema.ts.
// Os IPs vêm num texto (um por linha ou separados por vírgula) e a conta por IP exige ao menos um.
export const sipAccountFormSchema = z
    .object({
        username: sipUsernameSchema,
        authType: z.enum(sipAuthTypes),
        areaCode: sipAreaCodeSchema,
        addresses: z.string(),
        maxInbound: optionalChannels,
        maxOutbound: optionalChannels,
        routePlanId: z.string(),
        callerIdDidId: z.string(),
        allowExternalCallerId: z.boolean(),
        internalNote: internalNoteField,
    })
    .superRefine((form, ctx) => {
        if (form.authType !== "ip") return
        const list = parseAddresses(form.addresses)
        const issue = (message: string) => ctx.addIssue({ code: "custom", path: ["addresses"], message })
        if (list.length === 0) return issue("Informe ao menos um IP")
        if (list.length > 20) return issue("Máximo de 20 IPs")
        const invalid = list.find((address) => !isIp(address))
        if (invalid) return issue(`IP inválido: ${invalid}`)
        if (new Set(list).size !== list.length) issue("IP repetido")
    })
export type SipAccountForm = z.infer<typeof sipAccountFormSchema>

const orNull = (value: string) => (value === "" || value === NONE ? null : value)
const channelOrNull = (value: string) => (value === "" ? null : Number(value))

const basePayload = (form: SipAccountForm) => ({
    areaCode: form.areaCode,
    maxInbound: channelOrNull(form.maxInbound),
    maxOutbound: channelOrNull(form.maxOutbound),
    routePlanId: orNull(form.routePlanId),
    callerIdDidId: orNull(form.callerIdDidId),
    allowExternalCallerId: form.allowExternalCallerId,
    addresses: form.authType === "ip" ? parseAddresses(form.addresses) : [],
    ...notePayload(form),
})

export const toSipCreatePayload = (form: SipAccountForm) => ({
    ...basePayload(form),
    username: form.username,
    authType: form.authType,
})
// Usuário e tipo de autenticação não mudam depois de criada: ficam fora do PATCH.
export const toSipUpdatePayload = (form: SipAccountForm) => basePayload(form)

export const sipAccountToForm = (account: SipAccount | null, canSeeNote = false): SipAccountForm => ({
    username: account?.username ?? "",
    authType: account?.authType ?? "digest",
    areaCode: account?.areaCode ?? "",
    addresses: account?.addresses.join("\n") ?? "",
    maxInbound: account?.maxInbound == null ? "" : String(account.maxInbound),
    maxOutbound: account?.maxOutbound == null ? "" : String(account.maxOutbound),
    routePlanId: account?.routePlanId ?? NONE,
    callerIdDidId: account?.callerIdDidId ?? NONE,
    allowExternalCallerId: account?.allowExternalCallerId ?? false,
    internalNote: noteToForm(account?.internalNote, canSeeNote),
})

const PAGE_SIZE = 20

// `onSecret` recebe a senha gerada (criação e reset): o backend só a devolve nessa resposta.
export function useSipAccounts(tenantId: string, onSecret: (secret: GeneratedSecret) => void) {
    const qc = useQueryClient()
    const base = `/tenants/${tenantId}/sip-accounts`
    const [page, setPage] = useState(1)
    const [search, setSearchState] = useState("")
    const [status, setStatusState] = useState<SipStatusFilter>("all")
    const debouncedSearch = useDebouncedValue(search.trim())

    const params = {
        page,
        limit: PAGE_SIZE,
        search: debouncedSearch || undefined,
        status: status === "all" ? undefined : status,
    }

    const { data, isLoading: loading } = useQuery({
        queryKey: ["sip-accounts", tenantId, "list", params],
        queryFn: async () => (await api.get<Paginated<SipAccount>>(base, { params })).data,
        placeholderData: keepPreviousData,
    })

    const invalidate = () => qc.invalidateQueries({ queryKey: ["sip-accounts", tenantId] })
    const refreshOnNotFound = (err: unknown) => {
        if (apiStatus(err) === 404) void invalidate()
    }

    type WithPassword = { sipAccount: SipAccount; generatedPassword: string | null }
    const createMutation = useMutation({
        mutationFn: async (payload: ReturnType<typeof toSipCreatePayload>) =>
            (await api.post<WithPassword>(base, payload)).data,
        onSuccess: invalidate,
    })
    const updateMutation = useMutation({
        mutationFn: async ({
            id,
            payload,
        }: {
            id: string
            payload: Partial<ReturnType<typeof toSipUpdatePayload>> & { status?: SipStatus }
        }) => (await api.patch<{ sipAccount: SipAccount }>(`${base}/${id}`, payload)).data.sipAccount,
        onSuccess: invalidate,
    })
    const resetMutation = useMutation({
        mutationFn: async (id: string) => (await api.post<WithPassword>(`${base}/${id}/reset-password`)).data,
        onSuccess: invalidate,
    })
    const deleteMutation = useMutation({
        mutationFn: async (id: string) => api.delete(`${base}/${id}`),
        onSuccess: invalidate,
    })

    const createSipAccount = async (form: SipAccountForm) => {
        const result = await runWithToast(
            { loading: "Criando conta SIP...", success: "Conta SIP criada", error: "Erro ao criar conta SIP" },
            () => createMutation.mutateAsync(toSipCreatePayload(form)),
        )
        if (!result) return false
        if (result.generatedPassword)
            onSecret({
                title: "Conta SIP criada",
                account: result.sipAccount.sipUri,
                password: result.generatedPassword,
            })
        return true
    }

    const updateSipAccount = async (id: string, form: SipAccountForm) =>
        (await runWithToast(
            { loading: "Salvando conta SIP...", success: "Conta SIP atualizada", error: "Erro ao atualizar conta SIP" },
            () => updateMutation.mutateAsync({ id, payload: toSipUpdatePayload(form) }),
            refreshOnNotFound,
        )) !== null

    const changeSipStatus = async (id: string, next: SipStatus) =>
        (await runWithToast(
            {
                loading: "Atualizando status...",
                success: next === "active" ? "Conta desbloqueada" : "Conta bloqueada",
                error: "Erro ao atualizar status",
            },
            () => updateMutation.mutateAsync({ id, payload: { status: next } }),
            refreshOnNotFound,
        )) !== null

    const resetPassword = async (id: string) => {
        const result = await runWithToast(
            { loading: "Gerando senha...", success: "Senha gerada", error: "Erro ao gerar senha" },
            () => resetMutation.mutateAsync(id),
            refreshOnNotFound,
        )
        if (!result) return false
        if (result.generatedPassword)
            onSecret({ title: "Nova senha SIP", account: result.sipAccount.sipUri, password: result.generatedPassword })
        return true
    }

    const deleteSipAccount = async (id: string) => {
        const ok =
            (await runWithToast(
                { loading: "Apagando conta SIP...", success: "Conta SIP apagada", error: "Erro ao apagar conta SIP" },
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
    const setStatus = (value: SipStatusFilter) => {
        setStatusState(value)
        setPage(1)
    }

    return {
        accounts: data?.records ?? [],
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
        createSipAccount,
        updateSipAccount,
        changeSipStatus,
        resetPassword,
        deleteSipAccount,
    }
}

// Contas SIP do tenant para selects (destino de DID, filtros), até 100. Sem tenant escolhido não busca.
export function useSipAccountOptions(tenantId: string | null) {
    const { data, isLoading: loading } = useQuery({
        queryKey: ["sip-accounts", tenantId, "options"],
        queryFn: async () =>
            (await api.get<Paginated<SipAccount>>(`/tenants/${tenantId}/sip-accounts`, { params: { limit: 100 } })).data
                .records,
        enabled: Boolean(tenantId),
    })
    const accounts = data ?? []
    return {
        ids: accounts.map((account) => account.id),
        loading: loading && Boolean(tenantId),
        labels: Object.fromEntries(accounts.map((account) => [account.id, account.sipUri])) as Record<string, string>,
    }
}

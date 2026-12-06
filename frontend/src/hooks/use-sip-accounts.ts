// Recurso de contas SIP de um tenant: tipo do contrato, schema do formulário, CRUD, senha gerada e opções para selects.
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { z } from "zod"
import { useDebouncedValue } from "@/hooks/use-debounced-value"
import { api } from "@/lib/api"
import { apiStatus } from "@/lib/api-error"
import type { ApiGet } from "@/lib/api-schema"
import i18n from "@/lib/i18n"
import { internalNoteField, notePayload, noteToForm } from "@/lib/internal-note"
import { runWithToast } from "@/lib/mutation-toast"
import type { Paginated } from "@/lib/pagination"
import { blockedPrefixesField, prefixesPayload, prefixesToForm } from "@/lib/prefixes"

export type SipAccount = ApiGet<"/api/v1/tenants/{tenantId}/sip-accounts/">["records"][number]
export type GeneratedSecret = { title: string; account: string; password: string }

export const sipAuthTypes = ["digest", "ip"] as const
// Getters resolvem o idioma no uso (a troca de idioma em runtime não pode ficar presa num valor de módulo).
export const sipAuthTypeLabels: Record<string, string> = {
    get digest() {
        return i18n.t("sipAccounts:authType.digest")
    },
    get ip() {
        return i18n.t("sipAccounts:authType.ip")
    },
}
export const sipStatuses = ["active", "blocked"] as const
export type SipStatus = (typeof sipStatuses)[number]
export type SipStatusFilter = SipStatus | "all"
export const sipStatusLabels: Record<string, string> = {
    get active() {
        return i18n.t("sipAccounts:status.active")
    },
    get blocked() {
        return i18n.t("sipAccounts:status.blocked")
    },
}
export const sipStatusFilterLabels = (): Record<string, string> => ({
    all: i18n.t("sipAccounts:status.all"),
    active: sipStatusLabels.active as string,
    blocked: sipStatusLabels.blocked as string,
})

// Valor do select para "sem plano" e "sem DID": o Select não aceita string vazia como opção.
export const NONE = "none"

const isIp = (value: string) => z.ipv4().safeParse(value).success || z.ipv6().safeParse(value).success
export const parseAddresses = (raw: string) => raw.split(/[\s,;]+/).filter(Boolean)

const optionalChannels = z
    .string()
    .trim()
    .regex(/^\d*$/, "sipAccounts:validation.onlyDigits")
    .refine((value) => value === "" || Number(value) <= 10000, "sipAccounts:validation.maxChannels")

// Sublimites de CPS e de chamadas por minuto (ADR-0026): vazio herda o do tenant; `undefined` = quem edita não pode vê-los.
const optionalLimit = (max: number, message: string) =>
    z
        .string()
        .trim()
        .regex(/^\d*$/, "sipAccounts:validation.onlyDigits")
        .refine((value) => value === "" || (Number(value) >= 1 && Number(value) <= max), message)
        .optional()
const limitToForm = (value: number | null | undefined, canEdit: boolean) =>
    canEdit ? (value == null ? "" : String(value)) : undefined
const limitPayload = (key: "maxCps" | "maxCallsPerMinute" | "maxDailyMinutes", value: string | undefined) =>
    value === undefined ? {} : { [key]: value === "" ? null : Number(value) }

export const sipUsernameSchema = z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9._-]{2,64}$/, "sipAccounts:validation.invalidUsername")
export const sipAreaCodeSchema = z
    .string()
    .trim()
    .regex(/^[1-9]\d$/, "sipAccounts:validation.invalidAreaCode")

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
        maxCps: optionalLimit(10000, "sipAccounts:validation.cpsRange"),
        maxCallsPerMinute: optionalLimit(100000, "sipAccounts:validation.callsPerMinuteRange"),
        maxDailyMinutes: optionalLimit(1000000, "sipAccounts:validation.dailyMinutesRange"),
        routePlanId: z.string(),
        callerIdDidId: z.string(),
        allowExternalCallerId: z.boolean(),
        blockedPrefixes: blockedPrefixesField,
        internalNote: internalNoteField,
    })
    .superRefine((form, ctx) => {
        if (form.authType !== "ip") return
        const list = parseAddresses(form.addresses)
        const issue = (message: string) => ctx.addIssue({ code: "custom", path: ["addresses"], message })
        if (list.length === 0) return issue("sipAccounts:validation.enterIp")
        if (list.length > 20) return issue("sipAccounts:validation.maxIps")
        const invalid = list.find((address) => !isIp(address))
        if (invalid) return issue("sipAccounts:validation.invalidIp")
        if (new Set(list).size !== list.length) issue("sipAccounts:validation.duplicateIp")
    })
export type SipAccountForm = z.infer<typeof sipAccountFormSchema>

const orNull = (value: string) => (value === "" || value === NONE ? null : value)
const channelOrNull = (value: string) => (value === "" ? null : Number(value))

const basePayload = (form: SipAccountForm) => ({
    areaCode: form.areaCode,
    maxInbound: channelOrNull(form.maxInbound),
    maxOutbound: channelOrNull(form.maxOutbound),
    ...limitPayload("maxCps", form.maxCps),
    ...limitPayload("maxCallsPerMinute", form.maxCallsPerMinute),
    ...limitPayload("maxDailyMinutes", form.maxDailyMinutes),
    routePlanId: orNull(form.routePlanId),
    callerIdDidId: orNull(form.callerIdDidId),
    allowExternalCallerId: form.allowExternalCallerId,
    addresses: form.authType === "ip" ? parseAddresses(form.addresses) : [],
    ...prefixesPayload(form),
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
    // limites de uso são da equipe do provedor (a API recusa o admin do tenant)
    maxCps: limitToForm(account?.maxCps, canSeeNote),
    maxCallsPerMinute: limitToForm(account?.maxCallsPerMinute, canSeeNote),
    maxDailyMinutes: limitToForm(account?.maxDailyMinutes, canSeeNote),
    routePlanId: account?.routePlanId ?? NONE,
    callerIdDidId: account?.callerIdDidId ?? NONE,
    allowExternalCallerId: account?.allowExternalCallerId ?? false,
    // prefixos bloqueados são da equipe do provedor (a API recusa o admin do tenant)
    blockedPrefixes: prefixesToForm(account?.blockedPrefixes, canSeeNote),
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
            {
                loading: i18n.t("sipAccounts:toast.creating"),
                success: i18n.t("sipAccounts:toast.created"),
                error: i18n.t("sipAccounts:toast.createError"),
            },
            () => createMutation.mutateAsync(toSipCreatePayload(form)),
        )
        if (!result) return false
        if (result.generatedPassword)
            onSecret({
                title: i18n.t("sipAccounts:secret.created"),
                account: result.sipAccount.sipUri,
                password: result.generatedPassword,
            })
        return true
    }

    const updateSipAccount = async (id: string, form: SipAccountForm) =>
        (await runWithToast(
            {
                loading: i18n.t("sipAccounts:toast.saving"),
                success: i18n.t("sipAccounts:toast.updated"),
                error: i18n.t("sipAccounts:toast.updateError"),
            },
            () => updateMutation.mutateAsync({ id, payload: toSipUpdatePayload(form) }),
            refreshOnNotFound,
        )) !== null

    const changeSipStatus = async (id: string, next: SipStatus) =>
        (await runWithToast(
            {
                loading: i18n.t("sipAccounts:toast.updatingStatus"),
                success: i18n.t(next === "active" ? "sipAccounts:toast.unblocked" : "sipAccounts:toast.blocked"),
                error: i18n.t("sipAccounts:toast.statusError"),
            },
            () => updateMutation.mutateAsync({ id, payload: { status: next } }),
            refreshOnNotFound,
        )) !== null

    const resetPassword = async (id: string) => {
        const result = await runWithToast(
            {
                loading: i18n.t("sipAccounts:toast.generatingPassword"),
                success: i18n.t("sipAccounts:toast.passwordGenerated"),
                error: i18n.t("sipAccounts:toast.passwordError"),
            },
            () => resetMutation.mutateAsync(id),
            refreshOnNotFound,
        )
        if (!result) return false
        if (result.generatedPassword)
            onSecret({
                title: i18n.t("sipAccounts:secret.newPassword"),
                account: result.sipAccount.sipUri,
                password: result.generatedPassword,
            })
        return true
    }

    const deleteSipAccount = async (id: string) => {
        const ok =
            (await runWithToast(
                {
                    loading: i18n.t("sipAccounts:toast.deleting"),
                    success: i18n.t("sipAccounts:toast.deleted"),
                    error: i18n.t("sipAccounts:toast.deleteError"),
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

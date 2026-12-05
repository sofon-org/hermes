// Recurso de tenants (empresas clientes): tipo do contrato OpenAPI, schema do formulário, CRUD, listagem e opções para selects.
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
import { DEFAULT_TIME_ZONE } from "@/lib/time-zone"

export type Tenant = ApiGet<"/api/v1/tenants/">["records"][number]

export const tenantStatuses = ["active", "blocked"] as const
export type TenantStatus = (typeof tenantStatuses)[number]
export type TenantStatusFilter = TenantStatus | "all"

export const tenantStatusLabels: Record<string, string> = { active: "Ativo", blocked: "Bloqueado" }
export const tenantStatusFilterLabels: Record<string, string> = { all: "Todos os status", ...tenantStatusLabels }
export const blockSourceLabels: Record<string, string> = { manual: "pelo painel", ixc: "pelo IXC" }

const channels = z
    .string()
    .trim()
    .regex(/^\d+$/, "Informe um número")
    .refine((value) => Number(value) <= 10000, "Máximo de 10000")

// Espelha createTenantSchema e updateTenantSchema de backend/src/modules/tenants/schemas/tenant.schema.ts (o domínio usa
// a regex de sipDomainSchema em lib/domain/sip.ts). Status não entra: bloquear e desbloquear é ação da linha.
export const tenantFormSchema = z.object({
    name: z.string().trim().min(1, "Informe o nome").max(255, "Máximo de 255 caracteres"),
    sipDomain: z
        .string()
        .trim()
        .toLowerCase()
        .regex(
            /^(?=.{4,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/,
            "Domínio SIP inválido (ex: empresa.sip.exemplo.com.br)",
        ),
    maxInbound: channels,
    maxOutbound: channels,
    routePlanId: z.string().min(1, "Escolha o plano de rotas"),
    timezone: z.string().min(1, "Escolha o fuso horário"),
    internalNote: internalNoteField,
    ixcContractId: z
        .string()
        .trim()
        .regex(/^(\d+)?$/, "Só dígitos")
        .refine((value) => value === "" || Number(value) > 0, "Informe um contrato válido"),
})
export type TenantForm = z.infer<typeof tenantFormSchema>

// Contrato vazio vira null: no PATCH isso limpa o vínculo com o IXC.
export const toTenantPayload = (form: TenantForm) => ({
    name: form.name,
    sipDomain: form.sipDomain,
    maxInbound: Number(form.maxInbound),
    maxOutbound: Number(form.maxOutbound),
    routePlanId: form.routePlanId,
    timezone: form.timezone,
    ixcContractId: form.ixcContractId === "" ? null : Number(form.ixcContractId),
    ...notePayload(form),
})

export const tenantToForm = (tenant: Tenant | null, canSeeNote = true): TenantForm => ({
    name: tenant?.name ?? "",
    sipDomain: tenant?.sipDomain ?? "",
    maxInbound: String(tenant?.maxInbound ?? 10),
    maxOutbound: String(tenant?.maxOutbound ?? 10),
    routePlanId: tenant?.routePlanId ?? "",
    timezone: tenant?.timezone ?? DEFAULT_TIME_ZONE,
    ixcContractId: tenant?.ixcContractId ? String(tenant.ixcContractId) : "",
    internalNote: noteToForm(tenant?.internalNote, canSeeNote),
})

const PAGE_SIZE = 20

// Mutations compartilhadas pela listagem e pelo detalhe.
export function useTenantMutations() {
    const qc = useQueryClient()
    const invalidate = () => qc.invalidateQueries({ queryKey: ["tenants"] })
    const refreshOnNotFound = (err: unknown) => {
        if (apiStatus(err) === 404) void invalidate()
    }

    const createMutation = useMutation({
        mutationFn: async (payload: ReturnType<typeof toTenantPayload>) =>
            (await api.post<{ tenant: Tenant }>("/tenants", payload)).data.tenant,
        onSuccess: invalidate,
    })
    const updateMutation = useMutation({
        mutationFn: async ({
            id,
            payload,
        }: {
            id: string
            payload: Partial<ReturnType<typeof toTenantPayload>> & { status?: TenantStatus }
        }) => (await api.patch<{ tenant: Tenant }>(`/tenants/${id}`, payload)).data.tenant,
        onSuccess: invalidate,
    })
    const deleteMutation = useMutation({
        mutationFn: async (id: string) => api.delete(`/tenants/${id}`),
        onSuccess: invalidate,
    })

    const createTenant = async (form: TenantForm) =>
        (await runWithToast(
            { loading: "Criando tenant...", success: "Tenant criado", error: "Erro ao criar tenant" },
            () => createMutation.mutateAsync(toTenantPayload(form)),
        )) !== null

    const updateTenant = async (id: string, form: TenantForm) =>
        (await runWithToast(
            { loading: "Salvando tenant...", success: "Tenant atualizado", error: "Erro ao atualizar tenant" },
            () => updateMutation.mutateAsync({ id, payload: toTenantPayload(form) }),
            refreshOnNotFound,
        )) !== null

    const changeTenantStatus = async (id: string, next: TenantStatus) =>
        (await runWithToast(
            {
                loading: "Atualizando status...",
                success: next === "active" ? "Tenant desbloqueado" : "Tenant bloqueado",
                error: "Erro ao atualizar status",
            },
            () => updateMutation.mutateAsync({ id, payload: { status: next } }),
            refreshOnNotFound,
        )) !== null

    const deleteTenant = async (id: string) =>
        (await runWithToast(
            { loading: "Apagando tenant...", success: "Tenant apagado", error: "Erro ao apagar tenant" },
            () => deleteMutation.mutateAsync(id),
            refreshOnNotFound,
        )) !== null

    return { createTenant, updateTenant, changeTenantStatus, deleteTenant }
}

export function useTenants() {
    const mutations = useTenantMutations()
    const [page, setPage] = useState(1)
    const [search, setSearchState] = useState("")
    const [status, setStatusState] = useState<TenantStatusFilter>("all")
    const debouncedSearch = useDebouncedValue(search.trim())

    const params = {
        page,
        limit: PAGE_SIZE,
        search: debouncedSearch || undefined,
        status: status === "all" ? undefined : status,
    }

    const { data, isLoading: loading } = useQuery({
        queryKey: ["tenants", "list", params],
        queryFn: async () => (await api.get<Paginated<Tenant>>("/tenants", { params })).data,
        placeholderData: keepPreviousData,
    })

    const deleteTenant = async (id: string) => {
        const ok = await mutations.deleteTenant(id)
        if (ok && page > 1 && data?.records.length === 1) setPage(page - 1)
        return ok
    }

    const setSearch = (value: string) => {
        setSearchState(value)
        setPage(1)
    }
    const setStatus = (value: TenantStatusFilter) => {
        setStatusState(value)
        setPage(1)
    }

    return {
        ...mutations,
        deleteTenant,
        tenants: data?.records ?? [],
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
    }
}

export function useTenant(id: string) {
    const {
        data,
        isLoading: loading,
        error,
    } = useQuery({
        queryKey: ["tenants", "detail", id],
        queryFn: async () => (await api.get<{ tenant: Tenant }>(`/tenants/${id}`)).data.tenant,
    })
    return { tenant: data ?? null, loading, notFound: apiStatus(error) === 404 }
}

// Até 100 tenants para selects e filtros (teto de limit do backend).
export function useTenantOptions(enabled = true) {
    const { data, isLoading: loading } = useQuery({
        queryKey: ["tenants", "options"],
        queryFn: async () => (await api.get<Paginated<Tenant>>("/tenants", { params: { limit: 100 } })).data.records,
        enabled,
    })
    const tenants = data ?? []
    return { tenants, loading, labels: Object.fromEntries(tenants.map((tenant) => [tenant.id, tenant.name])) }
}

type RoutePlanOption = { id: string; name: string }

// Planos de rotas para o select do formulário (lista simples, até 100).
export function useRoutePlanOptions() {
    const { data, isLoading: loading } = useQuery({
        queryKey: ["route-plans", "options"],
        queryFn: async () =>
            (await api.get<Paginated<RoutePlanOption>>("/route-plans", { params: { limit: 100 } })).data.records,
    })
    const plans = data ?? []
    return {
        ids: plans.map((plan) => plan.id),
        loading,
        labels: Object.fromEntries(plans.map((plan) => [plan.id, plan.name])) as Record<string, string>,
    }
}

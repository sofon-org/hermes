// Recurso de DIDs (números de entrada): tipo do contrato, schema do formulário, CRUD paginado e opções para selects.
// DID sem tenant está em estoque (comprado e livre): não tem destino e a chamada para ele recebe 404/1.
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

export type Did = ApiGet<"/api/v1/dids/">["records"][number]

export const didDestinationTypes = ["sip_account", "ip"] as const
export const didDestinationLabels: Record<string, string> = { sip_account: "Conta SIP", ip: "IP do PABX" }

// Valor do select de tenant que significa "sem tenant" (estoque). Não existe como id de tenant.
export const STOCK = "stock"
export type DidStockFilter = "all" | "stock" | "assigned"
export const didStockFilterLabels: Record<string, string> = {
    all: "Todos os DIDs",
    stock: "Em estoque",
    assigned: "Atribuídos",
}

export const isStock = (tenantId: string) => tenantId === "" || tenantId === STOCK

const isIp = (value: string) => z.ipv4().safeParse(value).success || z.ipv6().safeParse(value).success

export const didNumberSchema = z
    .string()
    .trim()
    .transform((value) => value.replace(/^\+/, ""))
    .pipe(z.string().regex(/^[1-9]\d{7,14}$/, "Número E.164 inválido (ex: 5511912345678)"))

// Espelha createDidSchema e updateDidSchema de backend/src/modules/dids/schemas/did.schema.ts. O número aceita "+" e
// sai sem ele (e164Schema). Na edição só o destino muda, então número e tenant são ignorados no payload.
export const didFormSchema = z
    .object({
        number: didNumberSchema,
        // "stock" (ou vazio) = em estoque, sem destino
        tenantId: z.string(),
        destinationType: z.enum(didDestinationTypes),
        destinationSipAccountId: z.string(),
        destinationAddress: z.string().trim(),
        destinationPort: z
            .string()
            .trim()
            .regex(/^\d*$/, "Só dígitos")
            .refine((value) => value === "" || (Number(value) >= 1 && Number(value) <= 65535), "Porta de 1 a 65535"),
        internalNote: internalNoteField,
    })
    .superRefine((form, ctx) => {
        if (isStock(form.tenantId)) return
        if (form.destinationType === "sip_account" && !form.destinationSipAccountId)
            ctx.addIssue({ code: "custom", path: ["destinationSipAccountId"], message: "Escolha a conta SIP" })
        if (form.destinationType === "ip") {
            if (!form.destinationAddress)
                ctx.addIssue({ code: "custom", path: ["destinationAddress"], message: "Informe o IP" })
            else if (!isIp(form.destinationAddress))
                ctx.addIssue({ code: "custom", path: ["destinationAddress"], message: "IP inválido" })
        }
    })
export type DidFormInput = z.input<typeof didFormSchema>
export type DidForm = z.output<typeof didFormSchema>

// Destino sempre como bloco inteiro (tipo + alvo), com o alvo do outro tipo zerado.
export const toDestination = (form: DidForm) =>
    form.destinationType === "sip_account"
        ? {
              destinationType: "sip_account" as const,
              destinationSipAccountId: form.destinationSipAccountId,
              destinationAddress: null,
              destinationPort: null,
          }
        : {
              destinationType: "ip" as const,
              destinationSipAccountId: null,
              destinationAddress: form.destinationAddress,
              destinationPort: form.destinationPort === "" ? null : Number(form.destinationPort),
          }

// Em estoque vai só o número: sem tenant e sem destino (o backend recusa destino sem tenant).
export const toDidCreatePayload = (form: DidForm) =>
    isStock(form.tenantId)
        ? { number: form.number, tenantId: null, ...notePayload(form) }
        : { number: form.number, tenantId: form.tenantId, ...toDestination(form), ...notePayload(form) }
export const toDidUpdatePayload = (form: DidForm) => ({ ...toDestination(form), ...notePayload(form) })
// Atribuir um DID em estoque: tenant mais o destino inteiro.
export const toDidAssignPayload = (form: DidForm) => ({
    tenantId: form.tenantId,
    ...toDestination(form),
    ...notePayload(form),
})
// Devolver ao estoque: o backend apaga o destino e tira o DID do CallerID padrão das contas.
export const releasePayload = { tenantId: null }

export const didToForm = (did: Did | null, tenantId = "", canSeeNote = false): DidFormInput => ({
    number: did?.number ?? "",
    tenantId: did?.tenantId ?? (tenantId || STOCK),
    destinationType: did?.destinationType ?? "sip_account",
    destinationSipAccountId: did?.destinationSipAccountId ?? "",
    destinationAddress: did?.destinationAddress ?? "",
    destinationPort: did?.destinationPort == null ? "" : String(did.destinationPort),
    internalNote: noteToForm(did?.internalNote, canSeeNote),
})

const PAGE_SIZE = 20

export function useDids() {
    const qc = useQueryClient()
    const [page, setPage] = useState(1)
    const [search, setSearchState] = useState("")
    const [tenantId, setTenantIdState] = useState("all")
    const [stock, setStockState] = useState<DidStockFilter>("all")
    const debouncedSearch = useDebouncedValue(search.trim())

    const params = {
        page,
        limit: PAGE_SIZE,
        search: debouncedSearch || undefined,
        tenantId: tenantId === "all" ? undefined : tenantId,
        stock: stock === "all" ? undefined : stock === "stock",
    }

    const { data, isLoading: loading } = useQuery({
        queryKey: ["dids", "list", params],
        queryFn: async () => (await api.get<Paginated<Did>>("/dids", { params })).data,
        placeholderData: keepPreviousData,
    })

    const invalidate = () => qc.invalidateQueries({ queryKey: ["dids"] })
    const refreshOnNotFound = (err: unknown) => {
        if (apiStatus(err) === 404) void invalidate()
    }

    const createMutation = useMutation({
        mutationFn: async (payload: ReturnType<typeof toDidCreatePayload>) =>
            (await api.post<{ did: Did }>("/dids", payload)).data.did,
        onSuccess: invalidate,
    })
    const updateMutation = useMutation({
        mutationFn: async ({
            id,
            payload,
        }: {
            id: string
            payload:
                | ReturnType<typeof toDidUpdatePayload>
                | ReturnType<typeof toDidAssignPayload>
                | typeof releasePayload
        }) => (await api.patch<{ did: Did }>(`/dids/${id}`, payload)).data.did,
        onSuccess: invalidate,
    })
    const deleteMutation = useMutation({
        mutationFn: async (id: string) => api.delete(`/dids/${id}`),
        onSuccess: invalidate,
    })

    const createDid = async (form: DidForm) =>
        (await runWithToast({ loading: "Criando DID...", success: "DID criado", error: "Erro ao criar DID" }, () =>
            createMutation.mutateAsync(toDidCreatePayload(form)),
        )) !== null

    const updateDid = async (id: string, form: DidForm) =>
        (await runWithToast(
            { loading: "Salvando DID...", success: "DID atualizado", error: "Erro ao atualizar DID" },
            () => updateMutation.mutateAsync({ id, payload: toDidUpdatePayload(form) }),
            refreshOnNotFound,
        )) !== null

    const assignDid = async (id: string, form: DidForm) =>
        (await runWithToast(
            { loading: "Atribuindo DID...", success: "DID atribuído", error: "Erro ao atribuir DID" },
            () => updateMutation.mutateAsync({ id, payload: toDidAssignPayload(form) }),
            refreshOnNotFound,
        )) !== null

    const releaseDid = async (id: string) =>
        (await runWithToast(
            {
                loading: "Devolvendo ao estoque...",
                success: "DID devolvido ao estoque",
                error: "Erro ao devolver o DID",
            },
            () => updateMutation.mutateAsync({ id, payload: releasePayload }),
            refreshOnNotFound,
        )) !== null

    const deleteDid = async (id: string) => {
        const ok =
            (await runWithToast(
                { loading: "Apagando DID...", success: "DID apagado", error: "Erro ao apagar DID" },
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
    const setTenantId = (value: string) => {
        setTenantIdState(value)
        setPage(1)
    }
    const setStock = (value: DidStockFilter) => {
        setStockState(value)
        setPage(1)
    }

    return {
        dids: data?.records ?? [],
        total: data?.total ?? 0,
        limit: data?.limit ?? PAGE_SIZE,
        page,
        setPage,
        loading,
        search,
        setSearch,
        tenantId,
        setTenantId,
        stock,
        setStock,
        hasFilters: search !== "" || tenantId !== "all" || stock !== "all",
        createDid,
        updateDid,
        assignDid,
        releaseDid,
        deleteDid,
    }
}

// DIDs em estoque (sem tenant) para escolher no cadastro guiado de empresa, até 100.
export function useStockDids() {
    const { data, isLoading: loading } = useQuery({
        queryKey: ["dids", "stock-options"],
        queryFn: async () =>
            (await api.get<Paginated<Did>>("/dids", { params: { stock: true, limit: 100 } })).data.records,
        // o estoque muda por fora (devolver DID, apagar tenant): sempre busca de novo ao abrir
        staleTime: 0,
        refetchOnMount: "always",
    })
    const dids = data ?? []
    return {
        ids: dids.map((did) => did.id),
        loading,
        labels: Object.fromEntries(dids.map((did) => [did.id, did.number])) as Record<string, string>,
    }
}

// DIDs do tenant para o select de DID de caller ID da conta SIP, até 100. Sem tenant não busca.
export function useDidOptions(tenantId: string | null) {
    const { data, isLoading: loading } = useQuery({
        queryKey: ["dids", "options", tenantId],
        queryFn: async () =>
            (await api.get<Paginated<Did>>("/dids", { params: { tenantId, limit: 100 } })).data.records,
        enabled: Boolean(tenantId),
    })
    const dids = data ?? []
    return {
        ids: dids.map((did) => did.id),
        loading: loading && Boolean(tenantId),
        labels: Object.fromEntries(dids.map((did) => [did.id, did.number])) as Record<string, string>,
    }
}

// Busca o DID com exatamente este número (a busca da API é parcial, então confere a igualdade).
export async function findDidByNumber(number: string): Promise<Did | null> {
    const { data } = await api.get<Paginated<Did>>("/dids", { params: { search: number, limit: 20 } })
    return data.records.find((did) => did.number === number) ?? null
}

// DIDs de um tenant (até 100, teto da API), carregados só quando há tenant escolhido.
export function useTenantDids(tenantId: string | null) {
    const { data, isLoading: loading } = useQuery({
        queryKey: ["dids", "tenant", tenantId],
        queryFn: async () =>
            (await api.get<Paginated<Did>>("/dids", { params: { tenantId, limit: 100 } })).data.records,
        enabled: Boolean(tenantId),
        staleTime: 0,
    })
    return { dids: data ?? [], loading: loading && Boolean(tenantId) }
}

// Devolve os DIDs ao estoque em sequência; para no primeiro erro e avisa (nada fica pela metade sem o usuário saber).
export function useReleaseDids() {
    const qc = useQueryClient()
    return async (ids: string[]) => {
        const result = await runWithToast(
            {
                loading: "Devolvendo números ao estoque...",
                success: ids.length === 1 ? "Número devolvido ao estoque" : "Números devolvidos ao estoque",
                error: "Erro ao devolver os números",
            },
            async () => {
                for (const id of ids) await api.patch(`/dids/${id}`, releasePayload)
                return true
            },
        )
        await qc.invalidateQueries({ queryKey: ["dids"] })
        return result !== null
    }
}

// Tarifas de um tronco (custo por minuto por prefixo): tipo do contrato, formatação em R$, schema do formulário,
// leitura do CSV de importação e CRUD paginado com busca por prefixo.
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { toast } from "sonner"
import { z } from "zod"
import { useDebouncedValue } from "@/hooks/use-debounced-value"
import type { Trunk } from "@/hooks/use-trunks"
import { api } from "@/lib/api"
import { apiError, apiStatus } from "@/lib/api-error"
import type { ApiGet } from "@/lib/api-schema"
import { runWithToast } from "@/lib/mutation-toast"
import type { Paginated } from "@/lib/pagination"

export type TrunkRate = ApiGet<"/api/v1/trunks/{trunkId}/rates/">["records"][number]

export const MAX_IMPORT_ROWS = 10_000
export const MAX_COST = 999_999.999999
export const MAX_PREFIX_LENGTH = 32

// Exemplo mostrado no dialog de importação (separador ";" e vírgula decimal, como no Excel brasileiro).
// Colunas: prefixo;custo por minuto;incremento;mínimo;taxa por discagem (as três últimas são opcionais). 30/6 = mínimo 30, incremento 6.
export const importCsvExample =
    "prefixo;custo;incremento;minimo;taxa\n5511;0,0450;6;30;0\n5521;0,0520;6;30;0,01\n55119;0,0890;1;0;0"

const brl = new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 2,
    maximumFractionDigits: 6,
})

// R$ com 2 casas e até 6 quando o valor precisa (0,045 vira "R$ 0,045"); nulo vira "-".
export const formatCost = (value: number | null | undefined) =>
    value === null || value === undefined ? "-" : brl.format(value)

// Texto digitado para número: aceita "0,05" e "0.05", até 6 casas, sem sinal. Inválido vira NaN.
export const parseCost = (text: string) => {
    const clean = text.trim()
    return /^\d+([.,]\d{1,6})?$/.test(clean) ? Number(clean.replace(",", ".")) : Number.NaN
}

// Espelha createTrunkRateSchema de backend/src/modules/trunk-rates/schemas/trunk-rate.schema.ts. O prefixo aceita "+"
// (removido antes de enviar); incremento vazio vale 1 segundo.
export const trunkRateFormSchema = z.object({
    prefix: z
        .string()
        .trim()
        .regex(new RegExp(`^\\+?\\d{1,${MAX_PREFIX_LENGTH}}$`), `Só dígitos, de 1 a ${MAX_PREFIX_LENGTH}`),
    costPerMinute: z
        .string()
        .trim()
        .refine((value) => !Number.isNaN(parseCost(value)), "Informe o custo (até 6 casas decimais)")
        .refine((value) => !(parseCost(value) > MAX_COST), "Custo alto demais"),
    incrementSeconds: z
        .string()
        .trim()
        .refine((value) => value === "" || /^\d+$/.test(value), "Só dígitos")
        .refine((value) => value === "" || (Number(value) >= 1 && Number(value) <= 3600), "De 1 a 3600 segundos"),
    // duração mínima cobrada (o "30" do 30/6); vazio vale 0
    minSeconds: z
        .string()
        .trim()
        .refine((value) => value === "" || /^\d+$/.test(value), "Só dígitos")
        .refine((value) => value === "" || Number(value) <= 3600, "De 0 a 3600 segundos"),
    // taxa fixa por chamada atendida (custo por discagem); vazio vale 0
    connectionFee: z
        .string()
        .trim()
        .refine((value) => value === "" || !Number.isNaN(parseCost(value)), "Valor inválido (até 6 casas decimais)")
        .refine((value) => value === "" || !(parseCost(value) > MAX_COST), "Valor alto demais"),
})
export type TrunkRateForm = z.infer<typeof trunkRateFormSchema>

const normalizePrefix = (prefix: string) => prefix.trim().replace(/^\+/, "")

// Criação: incremento vazio usa o padrão do backend (1 s).
export const toCreateRatePayload = (form: TrunkRateForm) => ({
    prefix: normalizePrefix(form.prefix),
    costPerMinute: parseCost(form.costPerMinute),
    incrementSeconds: form.incrementSeconds === "" ? 1 : Number(form.incrementSeconds),
    minSeconds: form.minSeconds === "" ? 0 : Number(form.minSeconds),
    connectionFee: form.connectionFee === "" ? 0 : parseCost(form.connectionFee),
})
// Edição: o PATCH não tem default, então o incremento vazio também vira 1 explícito (o formulário sempre manda os três).
export const toUpdateRatePayload = toCreateRatePayload

export const trunkRateToForm = (rate: TrunkRate | null): TrunkRateForm => ({
    prefix: rate?.prefix ?? "",
    costPerMinute: rate ? String(rate.costPerMinute).replace(".", ",") : "",
    incrementSeconds: String(rate?.incrementSeconds ?? 1),
    minSeconds: String(rate?.minSeconds ?? 0),
    connectionFee: rate ? String(rate.connectionFee).replace(".", ",") : "0",
})

// "30/6" (mínimo/incremento, como na tabela do Magnus); sem mínimo mostra só o incremento.
export const billingLabel = (minSeconds: number, incrementSeconds: number) =>
    minSeconds > 0 ? `${minSeconds}/${incrementSeconds}` : `${incrementSeconds} s`

export type ImportMode = "merge" | "replace"
export const importModeLabels: Record<string, string> = { merge: "Mesclar", replace: "Substituir" }
export const importModeHints: Record<ImportMode, string> = {
    merge: "Cria as tarifas novas e atualiza as que já existem. Não apaga nada.",
    replace: "O arquivo vira a tabela do tronco: as tarifas que não estiverem nele são apagadas.",
}

export type ImportRow = {
    prefix: string
    costPerMinute: string
    incrementSeconds?: string
    minSeconds?: string
    connectionFee?: string
}
export type ImportResult = {
    created: number
    updated: number
    removed: number
    rejected: { row: number; prefix: string | null; reason: string }[]
}

const unquote = (cell: string) =>
    cell
        .trim()
        .replace(/^"(.*)"$/, "$1")
        .trim()

// Lê o CSV como veio: separador ";" (ou tab, ou "," se não houver nenhum dos dois), linhas em branco ignoradas e
// cabeçalho opcional (primeira linha com letras). O custo segue como texto: o backend aceita vírgula decimal.
// A "linha" que o backend recusa é a posição entre as linhas de dados enviadas, começando em 1.
export const parseRatesCsv = (text: string): { rows: ImportRow[]; error: string | null } => {
    const lines = text.split(/\r?\n/).filter((line) => line.trim() !== "")
    if (lines.length === 0) return { rows: [], error: "Cole ou escolha o CSV com as tarifas" }
    const separator = text.includes(";") ? ";" : text.includes("\t") ? "\t" : ","
    const rows = lines.map((line) => line.split(separator).map(unquote))
    if (/[a-z]/i.test(rows[0]?.join("") ?? "")) rows.shift()
    if (rows.length === 0) return { rows: [], error: "O arquivo só tem o cabeçalho" }
    if (rows.length > MAX_IMPORT_ROWS) return { rows: [], error: `Máximo de ${MAX_IMPORT_ROWS} linhas por arquivo` }
    return {
        rows: rows.map(([prefix = "", costPerMinute = "", incrementSeconds, minSeconds, connectionFee]) => ({
            prefix,
            costPerMinute,
            ...(incrementSeconds ? { incrementSeconds } : {}),
            ...(minSeconds ? { minSeconds } : {}),
            ...(connectionFee ? { connectionFee } : {}),
        })),
        error: null,
    }
}

// Detalhe do tronco (cabeçalho da tela de tarifas).
export function useTrunkDetail(id: string) {
    const {
        data,
        isLoading: loading,
        error,
    } = useQuery({
        queryKey: ["trunks", "detail", id],
        queryFn: async () => (await api.get<{ trunk: Trunk }>(`/trunks/${id}`)).data.trunk,
        // sem tronco escolhido (lista ainda carregando) a URL ficaria sem id e a API responderia erro de validação
        enabled: id !== "",
    })
    return { trunk: data ?? null, loading, notFound: apiStatus(error) === 404 }
}

const PAGE_SIZE = 20

export function useTrunkRates(trunkId: string) {
    const qc = useQueryClient()
    const [page, setPage] = useState(1)
    const [search, setSearchState] = useState("")
    const debouncedSearch = useDebouncedValue(search.trim())
    const base = `/trunks/${trunkId}/rates`

    const params = { page, limit: PAGE_SIZE, search: debouncedSearch || undefined }

    const { data, isLoading: loading } = useQuery({
        queryKey: ["trunk-rates", trunkId, params],
        queryFn: async () => (await api.get<Paginated<TrunkRate>>(base, { params })).data,
        placeholderData: keepPreviousData,
        enabled: trunkId !== "",
    })

    const invalidate = () => qc.invalidateQueries({ queryKey: ["trunk-rates", trunkId] })
    const refreshOnNotFound = (err: unknown) => {
        if (apiStatus(err) === 404) void invalidate()
    }

    const createMutation = useMutation({
        mutationFn: async (payload: ReturnType<typeof toCreateRatePayload>) =>
            (await api.post<{ rate: TrunkRate }>(base, payload)).data.rate,
        onSuccess: invalidate,
    })
    const updateMutation = useMutation({
        mutationFn: async ({ id, payload }: { id: string; payload: ReturnType<typeof toUpdateRatePayload> }) =>
            (await api.patch<{ rate: TrunkRate }>(`${base}/${id}`, payload)).data.rate,
        onSuccess: invalidate,
    })
    const deleteMutation = useMutation({
        mutationFn: async (id: string) => api.delete(`${base}/${id}`),
        onSuccess: invalidate,
    })
    const importMutation = useMutation({
        mutationFn: async ({ rows, mode }: { rows: ImportRow[]; mode: ImportMode }) =>
            (await api.post<ImportResult>(`${base}/import`, { rows, mode })).data,
        onSuccess: invalidate,
    })

    const createRate = async (form: TrunkRateForm) =>
        (await runWithToast(
            { loading: "Criando tarifa...", success: "Tarifa criada", error: "Erro ao criar tarifa" },
            () => createMutation.mutateAsync(toCreateRatePayload(form)),
        )) !== null

    const updateRate = async (id: string, form: TrunkRateForm) =>
        (await runWithToast(
            { loading: "Salvando tarifa...", success: "Tarifa atualizada", error: "Erro ao atualizar tarifa" },
            () => updateMutation.mutateAsync({ id, payload: toUpdateRatePayload(form) }),
            refreshOnNotFound,
        )) !== null

    const deleteRate = async (id: string) => {
        const ok =
            (await runWithToast(
                { loading: "Apagando tarifa...", success: "Tarifa apagada", error: "Erro ao apagar tarifa" },
                () => deleteMutation.mutateAsync(id),
                refreshOnNotFound,
            )) !== null
        if (ok && page > 1 && data?.records.length === 1) setPage(page - 1)
        return ok
    }

    // Devolve o resultado (com as linhas recusadas) ou null se a chamada falhou. Volta à página 1 ao terminar.
    const importRates = async (rows: ImportRow[], mode: ImportMode) => {
        try {
            const result = await importMutation.mutateAsync({ rows, mode })
            setPage(1)
            return result
        } catch (err) {
            toast.error(apiError(err, "Erro ao importar tarifas"))
            return null
        }
    }

    const setSearch = (value: string) => {
        setSearchState(value.replace(/\D/g, "").slice(0, MAX_PREFIX_LENGTH))
        setPage(1)
    }

    return {
        rates: data?.records ?? [],
        total: data?.total ?? 0,
        limit: data?.limit ?? PAGE_SIZE,
        page,
        setPage,
        loading,
        search,
        setSearch,
        hasFilters: search !== "",
        createRate,
        updateRate,
        deleteRate,
        importRates,
    }
}

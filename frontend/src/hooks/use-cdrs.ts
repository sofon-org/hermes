// Recurso de CDRs: tipos do contrato, rótulos de motivo (SIP + Q.850), montagem dos filtros e listagem paginada com exportação CSV.
import { keepPreviousData, useQuery } from "@tanstack/react-query"
import { format } from "date-fns"
import { useMemo, useState } from "react"
import { toast } from "sonner"
import { useDebouncedValue } from "@/hooks/use-debounced-value"
import { api } from "@/lib/api"
import { apiBlobError } from "@/lib/api-error"
import type { ApiGet } from "@/lib/api-schema"
import { downloadBlob } from "@/lib/download-blob"
import i18n from "@/lib/i18n"
import type { Paginated } from "@/lib/pagination"
import { DEFAULT_TIME_ZONE, dateToZonedLocal, zonedLocalToDate } from "@/lib/time-zone"

export type Cdr = ApiGet<"/api/v1/cdrs/">["records"][number]
export type CdrDirection = Cdr["direction"]
export type CdrDirectionFilter = CdrDirection | "all"
export type CdrResultFilter = "all" | "answered" | "failed"

// Getters resolvem o idioma no uso (a troca de idioma em runtime não pode ficar presa num valor de módulo).
export const cdrDirectionLabels: Record<string, string> = {
    get outbound() {
        return i18n.t("cdrs:direction.outbound")
    },
    get inbound() {
        return i18n.t("cdrs:direction.inbound")
    },
    get internal() {
        return i18n.t("cdrs:direction.internal")
    },
}
export const cdrDirectionFilterLabels = (): Record<string, string> => ({
    all: i18n.t("cdrs:direction.all"),
    outbound: cdrDirectionLabels.outbound as string,
    inbound: cdrDirectionLabels.inbound as string,
    internal: cdrDirectionLabels.internal as string,
})
export const cdrResultFilterLabels = (): Record<string, string> => ({
    all: i18n.t("cdrs:resultFilter.all"),
    answered: i18n.t("cdrs:resultFilter.answered"),
    failed: i18n.t("cdrs:resultFilter.failed"),
})

// Rótulos amigáveis por "SIP/Q.850" (tabela da fase 3 do plano). 403/21 serve a tenant bloqueado e destino bloqueado.
const knownReasons = new Set(["480/20", "486/17", "404/1", "403/21", "503/34", "503/38"])

export const cdrReasonLabel = (sipCode: number, q850Cause: number | null) => {
    const code = `${sipCode}/${q850Cause}`
    return q850Cause !== null && knownReasons.has(code) ? i18n.t(`cdrs:reason.${code.replace("/", "_")}`) : null
}

export const isCdrAnswered = (cdr: Pick<Cdr, "answeredAt">) => cdr.answeredAt !== null

export const MAX_RANGE_DAYS = 31
const DAY_MS = 86_400_000

// Valores do DateTimePicker ("aaaa-mm-ddThh:mm", relógio do fuso da empresa) dos últimos `hours` até agora.
export const lastHoursRange = (hours: number, now = new Date(), timeZone = DEFAULT_TIME_ZONE) => ({
    from: dateToZonedLocal(new Date(now.getTime() - hours * 3_600_000), timeZone),
    to: dateToZonedLocal(now, timeZone),
})

// Período por dias inteiros (os últimos `days` dias até hoje): início 00:00 e fim 23:59 no relógio do fuso.
export const lastDaysRange = (days: number, now = new Date(), timeZone = DEFAULT_TIME_ZONE) => {
    const from = dateToZonedLocal(new Date(now.getTime() - (days - 1) * DAY_MS), timeZone)
    return { from: `${from.slice(0, 10)}T00:00`, to: `${dateToZonedLocal(now, timeZone).slice(0, 10)}T23:59` }
}

// Mensagem de período inválido, ou null. O backend recusa início depois do fim e mais de 31 dias.
export const rangeError = (from: string, to: string, timeZone = DEFAULT_TIME_ZONE) => {
    const start = zonedLocalToDate(from, timeZone).getTime()
    const end = zonedLocalToDate(to, timeZone).getTime()
    if (Number.isNaN(start) || Number.isNaN(end)) return i18n.t("cdrs:range.required")
    if (start >= end) return i18n.t("cdrs:range.startBeforeEnd")
    if (end - start > MAX_RANGE_DAYS * DAY_MS) return i18n.t("cdrs:range.max", { days: MAX_RANGE_DAYS })
    return null
}

export type CdrFilters = {
    from: string
    to: string
    tenantId: string
    trunkId: string
    direction: CdrDirectionFilter
    result: CdrResultFilter
    number: string
}

// Só dígitos e um "+" inicial, como o backend aceita no filtro de número.
export const sanitizeNumber = (value: string) =>
    value
        .replace(/[^\d+]/g, "")
        .replace(/(?!^)\+/g, "")
        .slice(0, 20)

// Filtros comuns à listagem e à exportação (a exportação não tem página).
// O período vem do relógio do fuso da empresa e vira instante real aqui, nunca pelo fuso do navegador.
export const buildCdrFilterParams = (filters: CdrFilters, timeZone = DEFAULT_TIME_ZONE) => ({
    from: zonedLocalToDate(filters.from, timeZone).toISOString(),
    to: zonedLocalToDate(filters.to, timeZone).toISOString(),
    tenantId: filters.tenantId === "all" ? undefined : filters.tenantId,
    trunkId: filters.trunkId === "all" ? undefined : filters.trunkId,
    direction: filters.direction === "all" ? undefined : filters.direction,
    answered: filters.result === "all" ? undefined : filters.result === "answered",
    number: filters.number || undefined,
})

type Tenant = ApiGet<"/api/v1/tenants/">["records"][number]
type Trunk = ApiGet<"/api/v1/trunks/">["records"][number]

// Nomes de tenant e tronco para a tabela (o CDR só traz os ids). Até 100 de cada: o painel é de uma operação pequena.
export function useCdrLookups() {
    const tenants = useQuery({
        queryKey: ["tenants", "options"],
        queryFn: async () => (await api.get<Paginated<Tenant>>("/tenants", { params: { limit: 100 } })).data.records,
        staleTime: 60_000,
    })
    const trunks = useQuery({
        queryKey: ["trunks", "options"],
        queryFn: async () => (await api.get<Paginated<Trunk>>("/trunks", { params: { limit: 100 } })).data.records,
        staleTime: 60_000,
    })
    return {
        tenants: tenants.data ?? [],
        trunks: trunks.data ?? [],
        tenantNames: useMemo(() => new Map((tenants.data ?? []).map((t) => [t.id, t.name])), [tenants.data]),
        tenantZones: useMemo(() => new Map((tenants.data ?? []).map((t) => [t.id, t.timezone])), [tenants.data]),
        trunkNames: useMemo(() => new Map((trunks.data ?? []).map((t) => [t.id, t.name])), [trunks.data]),
    }
}

// Filtros na URL (`/cdrs?tenant=..&trunk=..&direction=outbound&result=failed&from=..&to=..&number=..&page=2`): o F5 e o link
// compartilhado voltam para a mesma busca. Valor padrão sai da URL; valor inválido é ignorado.
export type CdrExportFormat = "csv" | "xlsx" | "pdf"
export const cdrExportLabels = (): Record<CdrExportFormat, string> => ({
    csv: i18n.t("cdrs:export.csv"),
    xlsx: i18n.t("cdrs:export.xlsx"),
    pdf: i18n.t("cdrs:export.pdf"),
})

export type CdrSearch = {
    from?: string
    to?: string
    tenant?: string
    trunk?: string
    direction?: CdrDirection
    result?: Exclude<CdrResultFilter, "all">
    number?: string
    page?: number
}

const DATE_TIME_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/
const text = (value: unknown) => (typeof value === "string" && value ? value : undefined)

export const parseCdrSearch = (search: Record<string, unknown>): CdrSearch => {
    const from = text(search.from)
    const to = text(search.to)
    const number = text(search.number) ? sanitizeNumber(String(search.number)) : ""
    const page = Number(search.page)
    return {
        ...(from && DATE_TIME_PATTERN.test(from) ? { from } : {}),
        ...(to && DATE_TIME_PATTERN.test(to) ? { to } : {}),
        ...(text(search.tenant) ? { tenant: text(search.tenant) } : {}),
        ...(text(search.trunk) ? { trunk: text(search.trunk) } : {}),
        ...(search.direction === "outbound" || search.direction === "inbound" || search.direction === "internal"
            ? { direction: search.direction }
            : {}),
        ...(search.result === "answered" || search.result === "failed" ? { result: search.result } : {}),
        ...(number ? { number } : {}),
        ...(Number.isInteger(page) && page > 1 ? { page } : {}),
    }
}

const PAGE_SIZE = 10

// O estado dos filtros vive na URL (`search`); `onChange` aplica um pedaço novo. Mudou filtro: volta para a página 1.
export function useCdrs(
    search: CdrSearch,
    onChange: (patch: Partial<CdrSearch>) => void,
    timeZone = DEFAULT_TIME_ZONE,
) {
    // período padrão: últimos 7 dias, fixado na abertura da tela (não vai para a URL até o usuário escolher)
    const [defaultRange] = useState(() => lastDaysRange(7, new Date(), timeZone))
    const [exporting, setExporting] = useState(false)
    const range = { from: search.from ?? defaultRange.from, to: search.to ?? defaultRange.to }
    const page = search.page ?? 1
    const tenantId = search.tenant ?? "all"
    const trunkId = search.trunk ?? "all"
    const direction: CdrDirectionFilter = search.direction ?? "all"
    const result: CdrResultFilter = search.result ?? "all"
    const number = search.number ?? ""
    const debouncedNumber = useDebouncedValue(number)

    const error = rangeError(range.from, range.to, timeZone)
    const filters: CdrFilters = { ...range, tenantId, trunkId, direction, result, number: debouncedNumber }
    const filterParams = error ? null : buildCdrFilterParams(filters, timeZone)

    const {
        data,
        isLoading: loading,
        isFetching,
    } = useQuery({
        queryKey: ["cdrs", filterParams, page],
        queryFn: async () =>
            (
                await api.get<Paginated<Cdr> & { totalCapped: boolean }>("/cdrs", {
                    params: { ...filterParams, page, limit: PAGE_SIZE },
                })
            ).data,
        enabled: filterParams !== null,
        placeholderData: keepPreviousData,
    })

    const change = (patch: Partial<CdrSearch>) => onChange({ ...patch, page: undefined })
    const orNone = <T extends string>(value: T | "all") => (value === "all" ? undefined : value)

    const exportFile = async (kind: CdrExportFormat) => {
        if (!filterParams) return
        setExporting(true)
        try {
            const response = await api.get<Blob>("/cdrs/export", {
                params: { ...filterParams, format: kind },
                responseType: "blob",
                timeout: 0,
            })
            downloadBlob(response.data, `cdrs-${format(new Date(), "yyyyMMdd-HHmm")}.${kind}`)
        } catch (err) {
            toast.error(await apiBlobError(err, i18n.t("cdrs:export.error")))
        } finally {
            setExporting(false)
        }
    }

    const hasFilters =
        tenantId !== "all" || trunkId !== "all" || direction !== "all" || result !== "all" || number !== ""

    return {
        cdrs: data?.records ?? [],
        total: data?.total ?? 0,
        totalCapped: data?.totalCapped ?? false,
        limit: data?.limit ?? PAGE_SIZE,
        page,
        setPage: (value: number) => onChange({ page: value > 1 ? value : undefined }),
        filterParams,
        loading: loading && filterParams !== null,
        // trocando de página ou filtro com a lista anterior ainda na tela
        fetching: isFetching && !loading,
        range,
        setRange: (value: { from: string; to: string }) => change(value),
        rangeError: error,
        tenantId,
        setTenantId: (value: string) => change({ tenant: orNone(value) }),
        trunkId,
        setTrunkId: (value: string) => change({ trunk: orNone(value) }),
        direction,
        setDirection: (value: CdrDirectionFilter) => change({ direction: orNone(value) }),
        result,
        setResult: (value: CdrResultFilter) => change({ result: orNone(value) }),
        number,
        setNumber: (value: string) => change({ number: sanitizeNumber(value) || undefined }),
        hasFilters,
        // inclui o período escolhido: voltar ao padrão também é limpar
        canClear: search.from !== undefined || search.to !== undefined || search.page !== undefined || hasFilters,
        clearFilters: () =>
            onChange({
                from: undefined,
                to: undefined,
                tenant: undefined,
                trunk: undefined,
                direction: undefined,
                result: undefined,
                number: undefined,
                page: undefined,
            }),
        exporting,
        exportFile,
    }
}

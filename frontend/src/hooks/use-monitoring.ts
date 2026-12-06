// Monitoramento: troncos no ar ou caídos (sonda OPTIONS do Kamailio), ramais registrados e histórico de quedas.
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { formatDistanceToNowStrict } from "date-fns"
import { enUS, ptBR } from "date-fns/locale"
import { useState } from "react"
import { api } from "@/lib/api"
import type { ApiGet } from "@/lib/api-schema"
import i18n from "@/lib/i18n"
import { formatNumber } from "@/lib/locale"
import { runWithToast } from "@/lib/mutation-toast"
import type { Paginated } from "@/lib/pagination"
import { useDebouncedValue } from "./use-debounced-value"

export type MonitoringOverview = ApiGet<"/api/v1/monitoring/overview">["overview"]
export type TrunkStatus = MonitoringOverview["trunks"][number]
export type ExtensionStatus = ApiGet<"/api/v1/monitoring/extensions">["records"][number]
export type MonitorEvent = ApiGet<"/api/v1/monitoring/events">["records"][number]
export type TenantGroup = ApiGet<"/api/v1/monitoring/tenants">["records"][number]
export type InfraHealth = ApiGet<"/api/v1/monitoring/infra">["infra"]
export type InfraService = InfraHealth["services"][number]

export const BLOCK_MINUTES = 30
export const blockLabel = (state: "up" | "down" | "unknown") => i18n.t(`monitoring:block.${state}`)

export const MONITORING_REFRESH_MS = 10_000
// O worker confere a cada 15 s por padrão: sem checagem há mais de 1 min ele provavelmente está parado.
export const STALE_AFTER_MS = 60_000

export const eventTypeFilterLabels = (): Record<string, string> => ({
    all: i18n.t("monitoring:eventTypes.all"),
    trunk: i18n.t("monitoring:eventTypes.trunk"),
    extension: i18n.t("monitoring:eventTypes.extension"),
})
export type EventTypeFilter = "all" | "trunk" | "extension"

export const eventStateLabel = (state: MonitorEvent["state"]) => i18n.t(`monitoring:eventState.${state}`)

// "há 3 min", "há 2 horas": quanto tempo faz desde uma data.
export const since = (iso: string | null) =>
    iso
        ? formatDistanceToNowStrict(new Date(iso), { locale: i18n.language === "pt-BR" ? ptBR : enUS, addSuffix: true })
        : "-"

// "há 8 min", "há 45 s": curto, para cartões e linhas onde o texto por extenso não cabe.
export const sinceShort = (iso: string | null, now = Date.now()) =>
    iso
        ? i18n.t("monitoring:ago", {
              span: formatSpan(Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000))),
          })
        : "-"

// `detail` do backend é um código (ex: `redis_down`) com parâmetros opcionais; linhas antigas guardam texto livre, que passa direto.
export const translateDetail = (detail: string, params?: Record<string, number>) =>
    i18n.t(`monitoring:detail.${detail}`, { ...params, defaultValue: detail })

// Troncos que a sonda deu como caídos viram aviso no painel (o estado real, não a dedução pelo ASR).
export const findTrunksDown = (overview: MonitoringOverview | null) =>
    (overview?.trunks ?? [])
        .filter((trunk) => trunk.state === "down")
        .map((trunk) => ({
            id: `down-${trunk.id}`,
            title: i18n.t("monitoring:issues.trunkDown.title", { name: trunk.name }),
            detail: i18n.t("monitoring:issues.trunkDown.detail", {
                host: trunk.host,
                port: trunk.port,
                since: since(trunk.since),
            }),
        }))

// Duração em segundos por extenso curto: "45 s", "2 min", "3 h", "2 d".
export const formatSpan = (seconds: number) => {
    if (seconds >= 86400) return `${Math.floor(seconds / 86400)} d`
    if (seconds >= 3600) return `${Math.floor(seconds / 3600)} h`
    if (seconds >= 60) return `${Math.floor(seconds / 60)} min`
    return `${seconds} s`
}

// O worker está vivo? Sem checagem recente os estados mostrados podem estar velhos.
export const isStale = (lastCheckAt: string | null, now = Date.now()) =>
    lastCheckAt === null || now - new Date(lastCheckAt).getTime() > STALE_AFTER_MS

export function useMonitoringOverview() {
    const { data, isLoading: loading } = useQuery({
        queryKey: ["monitoring", "overview"],
        queryFn: async () => (await api.get<{ overview: MonitoringOverview }>("/monitoring/overview")).data.overview,
        refetchInterval: MONITORING_REFRESH_MS,
    })
    return { overview: data ?? null, loading }
}

const PAGE_SIZE = 20

// Empresa com muitos ramais offline de uma vez: quase sempre é a rede ou o PABX dela, não cada telefone.
export const MASS_DROP_MIN = 3
export const isMassDrop = (group: Pick<TenantGroup, "offline" | "total">) =>
    group.offline >= MASS_DROP_MIN && group.offline * 2 >= group.total

// Disponibilidade em texto: "99,9%" (pt-BR) ou "99.9%" (en), ou "-" quando ainda não há dado.
export const formatAvailability = (percent: number | null) =>
    percent === null ? "-" : `${formatNumber(percent, { maximumFractionDigits: 1 })}%`

// Tom da disponibilidade: abaixo de 95% é problema, abaixo de 99,5% é atenção.
export const availabilityTone = (percent: number | null): "success" | "warning" | "danger" | "neutral" =>
    percent === null ? "neutral" : percent < 95 ? "danger" : percent < 99.5 ? "warning" : "success"

export function useMonitoredTenants() {
    const [page, setPage] = useState(1)
    const [problems, setProblemsValue] = useState(false)
    const [search, setSearchValue] = useState("")
    const debounced = useDebouncedValue(search.trim())
    const params = {
        page,
        limit: PAGE_SIZE,
        problems: problems ? "true" : undefined,
        search: debounced || undefined,
    }
    const { data, isLoading: loading } = useQuery({
        queryKey: ["monitoring", "tenants", params],
        queryFn: async () => (await api.get<Paginated<TenantGroup>>("/monitoring/tenants", { params })).data,
        placeholderData: keepPreviousData,
        refetchInterval: MONITORING_REFRESH_MS,
    })
    const setProblems = (value: boolean) => {
        setProblemsValue(value)
        setPage(1)
    }
    const setSearch = (value: string) => {
        setSearchValue(value)
        setPage(1)
    }
    return {
        groups: data?.records ?? [],
        total: data?.total ?? 0,
        limit: data?.limit ?? PAGE_SIZE,
        page,
        setPage,
        loading,
        problems,
        setProblems,
        search,
        setSearch,
        hasFilters: problems || debounced !== "",
    }
}

// Ramais de uma empresa, carregados só quando o grupo é aberto (offline primeiro, vem assim da API).
export function useTenantExtensions(tenantId: string, enabled: boolean) {
    const { data, isLoading: loading } = useQuery({
        queryKey: ["monitoring", "tenant-extensions", tenantId],
        queryFn: async () =>
            (await api.get<Paginated<ExtensionStatus>>("/monitoring/extensions", { params: { tenantId, limit: 100 } }))
                .data,
        enabled,
        refetchInterval: MONITORING_REFRESH_MS,
    })
    return { extensions: data?.records ?? [], loading }
}

export function useMonitorEvents() {
    const [page, setPage] = useState(1)
    const [entityType, setEntityTypeValue] = useState<EventTypeFilter>("all")
    const params = { page, limit: PAGE_SIZE, entityType: entityType === "all" ? undefined : entityType }
    const { data, isLoading: loading } = useQuery({
        queryKey: ["monitoring", "events", params],
        queryFn: async () => (await api.get<Paginated<MonitorEvent>>("/monitoring/events", { params })).data,
        placeholderData: keepPreviousData,
        refetchInterval: MONITORING_REFRESH_MS,
    })
    const setEntityType = (value: EventTypeFilter) => {
        setEntityTypeValue(value)
        setPage(1)
    }
    return {
        events: data?.records ?? [],
        total: data?.total ?? 0,
        limit: data?.limit ?? PAGE_SIZE,
        page,
        setPage,
        loading,
        entityType,
        setEntityType,
    }
}

// Saúde da infraestrutura (Postgres, Redis, RabbitMQ, Kamailio, RTPengine, worker, fila de CDR, IPs banidos). Só consulta
// com `enabled`: a aba fecha, o polling para.
export function useInfraHealth(enabled = true) {
    const {
        data,
        isLoading: loading,
        isError,
    } = useQuery({
        queryKey: ["monitoring", "infra"],
        queryFn: async () => (await api.get<{ infra: InfraHealth }>("/monitoring/infra")).data.infra,
        refetchInterval: MONITORING_REFRESH_MS,
        enabled,
    })
    return { infra: data ?? null, loading, failed: isError && !data }
}

// Libera um IP banido por flood ou por falhas de autenticação.
export function useUnbanIp() {
    const queryClient = useQueryClient()
    const mutation = useMutation({
        mutationFn: async (ip: string) => api.post("/monitoring/infra/unban", { ip }),
        onSuccess: () => queryClient.invalidateQueries({ queryKey: ["monitoring", "infra"] }),
    })
    return (ip: string) =>
        runWithToast(
            {
                loading: i18n.t("monitoring:security.unbanning"),
                success: i18n.t("monitoring:security.unbanned", { ip }),
                error: i18n.t("monitoring:security.unbanFailed"),
            },
            () => mutation.mutateAsync(ip),
        ).then((result) => result !== null)
}

export const serviceStatusLabel = (status: InfraService["status"]) => i18n.t(`monitoring:service.status.${status}`)

// Bytes em MB ou GB legíveis: "4,8 MB".
export const formatBytes = (bytes: number) => {
    const mb = bytes / 1048576
    return mb >= 1024
        ? `${formatNumber(mb / 1024, { maximumFractionDigits: 1 })} GB`
        : `${formatNumber(mb, { maximumFractionDigits: 1 })} MB`
}

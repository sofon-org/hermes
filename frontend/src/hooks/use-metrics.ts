// Métricas do painel: canais ativos (com polling) e resumo do período (tentativas, ASR, ACD, minutos).
import { keepPreviousData, useQuery } from "@tanstack/react-query"
import { startOfDay, subDays, subHours } from "date-fns"
import { useState } from "react"
import { api } from "@/lib/api"
import type { ApiGet } from "@/lib/api-schema"
import i18n from "@/lib/i18n"
import { formatNumber } from "@/lib/locale"

export type ChannelsResponse = ApiGet<"/api/v1/metrics/channels">
export type MetricsSummary = ApiGet<"/api/v1/metrics/summary">["summary"]
export type MetricsTotals = MetricsSummary["totals"]

export const summaryPeriods = ["today", "24h", "7d"] as const
export type SummaryPeriod = (typeof summaryPeriods)[number]
export const summaryPeriodLabels = (): Record<string, string> =>
    Object.fromEntries(summaryPeriods.map((period) => [period, i18n.t(`dashboard:periods.${period}`)]))

export const CHANNELS_REFRESH_MS = 5_000
export const SUMMARY_REFRESH_MS = 60_000

// Intervalo do período curto, calculado na hora da requisição para o "agora" não ficar velho entre as atualizações.
export const periodRange = (period: SummaryPeriod, now = new Date()) => {
    const from = period === "today" ? startOfDay(now) : period === "24h" ? subHours(now, 24) : subDays(now, 7)
    return { from: from.toISOString(), to: now.toISOString() }
}

export const formatPercent = (ratio: number) =>
    `${formatNumber(ratio * 100, { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`

export const formatMinutes = (minutes: number) => formatNumber(minutes, { maximumFractionDigits: 1 })

// Duração em segundos como "m:ss" (ou "h:mm:ss" a partir de uma hora).
export const formatDuration = (seconds: number) => {
    const total = Math.round(seconds)
    const h = Math.floor(total / 3600)
    const m = Math.floor((total % 3600) / 60)
    const s = String(total % 60).padStart(2, "0")
    return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${s}` : `${m}:${s}`
}

export function useChannels() {
    const { data, isLoading: loading } = useQuery({
        queryKey: ["metrics", "channels"],
        queryFn: async () => (await api.get<ChannelsResponse>("/metrics/channels")).data.channels,
        refetchInterval: CHANNELS_REFRESH_MS,
    })
    return { channels: data ?? null, loading }
}

export function useMetricsSummary() {
    const [period, setPeriod] = useState<SummaryPeriod>("24h")
    const { data, isLoading: loading } = useQuery({
        queryKey: ["metrics", "summary", period],
        queryFn: async () =>
            (await api.get<{ summary: MetricsSummary }>("/metrics/summary", { params: periodRange(period) })).data
                .summary,
        refetchInterval: SUMMARY_REFRESH_MS,
        placeholderData: keepPreviousData,
    })
    return { summary: data ?? null, loading, period, setPeriod }
}

export type AttentionIssue = { id: string; title: string; detail: string }

const MIN_ATTEMPTS_TO_FLAG = 3
const LOW_ASR = 0.2

// Operadoras com taxa de atendimento muito baixa no período (com um mínimo de tentativas, senão uma falha isolada alarma).
export const findAttention = (summary: MetricsSummary | null): AttentionIssue[] =>
    (summary?.byTrunk ?? [])
        .filter((row) => row.attempts >= MIN_ATTEMPTS_TO_FLAG && row.asr < LOW_ASR)
        .map((row) => ({
            id: row.trunkId,
            title: i18n.t("dashboard:issues.lowAsr.title", {
                name: row.trunkName ?? i18n.t("dashboard:issues.lowAsr.fallbackName"),
            }),
            detail: i18n.t("dashboard:issues.lowAsr.detail", {
                asr: formatPercent(row.asr),
                attempts: row.attempts,
            }),
        }))

export type MetricTone = "success" | "warning" | "danger"

// Cor de estado da taxa de atendimento: só julga com tentativas suficientes (poucas chamadas não dizem nada).
export const asrTone = (asr: number, attempts: number): MetricTone | null => {
    if (attempts < MIN_ATTEMPTS_TO_FLAG) return null
    if (asr >= 0.6) return "success"
    if (asr >= LOW_ASR + 0.1) return "warning"
    return "danger"
}

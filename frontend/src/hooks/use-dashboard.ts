// Dados do painel inicial além das métricas: chamadas recentes e o checklist de montar um cliente que liga.
import { useQuery } from "@tanstack/react-query"
import type { MonitoringOverview } from "@/hooks/use-monitoring"
import { api } from "@/lib/api"
import type { Paginated } from "@/lib/pagination"
import { buildCdrFilterParams, type Cdr, cdrReasonLabel, isCdrAnswered, lastHoursRange } from "./use-cdrs"
import type { AttentionIssue, MetricsSummary } from "./use-metrics"
import type { Trunk } from "./use-trunks"

const RECENT_REFRESH_MS = 30_000

export function useRecentCalls(limit = 6) {
    const { data, isLoading: loading } = useQuery({
        queryKey: ["cdrs", "recent", limit],
        queryFn: async () => {
            const params = buildCdrFilterParams({
                ...lastHoursRange(24 * 7),
                tenantId: "all",
                trunkId: "all",
                direction: "all",
                result: "all",
                number: "",
            })
            return (await api.get<Paginated<Cdr>>("/cdrs", { params: { ...params, page: 1, limit } })).data.records
        },
        refetchInterval: RECENT_REFRESH_MS,
    })
    return { calls: data ?? [], loading }
}

export type SetupStep = { id: string; label: string; hint: string; done: boolean; to: string }

const total = async (url: string, params: Record<string, unknown> = {}) =>
    (await api.get<Paginated<{ id: string }>>(url, { params: { ...params, limit: 1 } })).data

// Cada passo sai de uma consulta de contagem; o primeiro sem feito é o próximo a fazer.
export function useSetupChecklist() {
    const { data, isLoading: loading } = useQuery({
        queryKey: ["dashboard", "setup"],
        queryFn: async (): Promise<SetupStep[]> => {
            const [trunks, plans, tenants, dids] = await Promise.all([
                total("/trunks", { status: "active" }),
                total("/route-plans"),
                total("/tenants"),
                total("/dids", { stock: false }),
            ])
            const firstPlan = plans.records[0]
            const firstTenant = tenants.records[0]
            // a lista de rotas do plano não é paginada: não aceita `limit`
            const [routes, accounts] = await Promise.all([
                firstPlan
                    ? api.get<{ routes: unknown[] }>(`/route-plans/${firstPlan.id}/routes`).then((res) => res.data)
                    : null,
                firstTenant ? total(`/tenants/${firstTenant.id}/sip-accounts`) : null,
            ])
            return [
                {
                    id: "trunk",
                    label: "Cadastrar uma operadora",
                    hint: "Um tronco ativo, por IP ou REGISTER",
                    done: trunks.total > 0,
                    to: "/trunks",
                },
                {
                    id: "route",
                    label: "Criar uma rota de saída",
                    hint: "Prefixo apontando para um grupo de tronco",
                    done: (routes?.routes.length ?? 0) > 0,
                    to: firstPlan ? `/route-plans/${firstPlan.id}` : "/route-plans",
                },
                {
                    id: "tenant",
                    label: "Criar um tenant",
                    hint: "A empresa cliente, com domínio SIP próprio",
                    done: tenants.total > 0,
                    to: "/tenants/new",
                },
                {
                    id: "account",
                    label: "Criar uma conta SIP",
                    hint: "O ramal que o telefone vai registrar",
                    done: (accounts?.total ?? 0) > 0,
                    to: firstTenant ? `/tenants/${firstTenant.id}` : "/tenants",
                },
                {
                    id: "did",
                    label: "Atribuir um DID",
                    hint: "O número de entrada com destino",
                    done: dids.total > 0,
                    to: "/dids",
                },
            ]
        },
        refetchOnMount: "always",
    })
    return { steps: data ?? [], loading }
}

const DAY_MS = 86_400_000
const MIN_STREAK = 3

// Chamadas das últimas 24 h, todas falhando (e pelo menos MIN_STREAK): é o sinal mais claro de que algo quebrou.
export const findRecentFailures = (calls: Cdr[], now = Date.now()): AttentionIssue[] => {
    const recent = calls.filter((call) => now - new Date(call.startedAt).getTime() < DAY_MS)
    if (recent.length < MIN_STREAK || recent.some(isCdrAnswered)) return []
    const counts = new Map<string, number>()
    for (const call of recent) {
        const reason = cdrReasonLabel(call.sipCode, call.q850Cause) ?? `SIP ${call.sipCode}`
        counts.set(reason, (counts.get(reason) ?? 0) + 1)
    }
    const [top] = [...counts.entries()].sort((a, b) => b[1] - a[1])
    return [
        {
            id: "recent-failures",
            title: `As últimas ${recent.length} chamadas falharam`,
            detail: `Motivo mais comum: ${top?.[0] ?? "sem motivo"}. Veja o detalhe no CDR.`,
        },
    ]
}

export type OperatorHealth = {
    id: string
    name: string
    target: string
    // down = a sonda OPTIONS não obteve resposta (fora do ar); failing = no ar, mas quase nada completa (ASR baixo)
    state: "active" | "failing" | "inactive" | "down"
    asr: number | null
}

// Troncos com o estado do período: inativo, falhando (ASR muito baixo com tentativas) ou ativo.
export function useOperatorHealth(summary: MetricsSummary | null, overview: MonitoringOverview | null = null) {
    const { data, isLoading: loading } = useQuery({
        queryKey: ["trunks", "health"],
        queryFn: async () => (await api.get<Paginated<Trunk>>("/trunks", { params: { limit: 8 } })).data.records,
        refetchInterval: RECENT_REFRESH_MS,
    })
    const rows = new Map((summary?.byTrunk ?? []).map((row) => [row.trunkId, row]))
    const probes = new Map((overview?.trunks ?? []).map((trunk) => [trunk.id, trunk.state]))
    const operators: OperatorHealth[] = (data ?? []).map((trunk) => {
        const row = rows.get(trunk.id)
        const failing = row !== undefined && row.attempts >= 3 && row.asr < 0.2
        return {
            id: trunk.id,
            name: trunk.name,
            target: `${trunk.host}:${trunk.port}`,
            state:
                trunk.status !== "active"
                    ? "inactive"
                    : probes.get(trunk.id) === "down"
                      ? "down"
                      : failing
                        ? "failing"
                        : "active",
            asr: row ? row.asr : null,
        }
    })
    return { operators, loading }
}

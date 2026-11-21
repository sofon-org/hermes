// Métricas de requisição em memória (por processo): janela deslizante das últimas N latências e contadores por classe de status.
// Percentil por nearest-rank sobre a janela. Em N réplicas cada uma reporta a própria visão (agregar no coletor).
const WINDOW_SIZE = 2000
const round = (n: number) => Math.round(n * 100) / 100

// Estado da janela encapsulado na instância: testes criam a sua ou chamam `reset`.
export const createRequestMetrics = (windowSize = WINDOW_SIZE) => {
    const samples = new Float64Array(windowSize)
    let cursor = 0
    let filled = 0
    let total = 0
    const byClass = { '2xx': 0, '3xx': 0, '4xx': 0, '5xx': 0 }

    return {
        record: (durationMs: number, statusCode: number) => {
            samples[cursor] = durationMs
            cursor = (cursor + 1) % windowSize
            if (filled < windowSize) filled++
            total++
            if (statusCode >= 500) byClass['5xx']++
            else if (statusCode >= 400) byClass['4xx']++
            else if (statusCode >= 300) byClass['3xx']++
            else byClass['2xx']++
        },
        get: () => {
            const sorted = Array.from(samples.subarray(0, filled)).sort((a, b) => a - b)
            const pick = (p: number) =>
                sorted.length ? round(sorted[Math.max(0, Math.ceil((p / 100) * sorted.length) - 1)] ?? 0) : 0
            return {
                total,
                windowSize: sorted.length,
                statusCodes: { ...byClass },
                latencyMs: {
                    p50: pick(50),
                    p90: pick(90),
                    p95: pick(95),
                    p99: pick(99),
                    max: sorted.length ? round(sorted[sorted.length - 1] ?? 0) : 0,
                },
            }
        },
        reset: () => {
            cursor = 0
            filled = 0
            total = 0
            byClass['2xx'] = byClass['3xx'] = byClass['4xx'] = byClass['5xx'] = 0
        },
    }
}

const requestMetrics = createRequestMetrics()

export const recordRequest = requestMetrics.record
export const getRequestMetrics = requestMetrics.get
export const resetRequestMetrics = requestMetrics.reset

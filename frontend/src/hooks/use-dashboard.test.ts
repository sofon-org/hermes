// Testes das regras de alerta do painel: falhas em sequência, operadora com ASR baixo e tom do ASR.
import { describe, expect, it } from "vitest"
import type { Cdr } from "./use-cdrs"
import { findRecentFailures } from "./use-dashboard"
import { asrTone, findAttention, type MetricsSummary } from "./use-metrics"

const NOW = new Date("2026-11-25T12:00:00Z").getTime()
const call = (minutesAgo: number, answered: boolean) =>
    ({
        id: String(minutesAgo),
        startedAt: new Date(NOW - minutesAgo * 60_000).toISOString(),
        answeredAt: answered ? new Date(NOW).toISOString() : null,
        sipCode: answered ? 200 : 503,
        q850Cause: answered ? null : 38,
    }) as unknown as Cdr

describe("findRecentFailures", () => {
    it("avisa quando todas as chamadas recentes falharam", () => {
        const [issue] = findRecentFailures([call(5, false), call(10, false), call(20, false)], NOW)
        expect(issue?.title).toBe("As últimas 3 chamadas falharam")
        expect(issue?.detail).toContain("Operadoras falharam")
    })

    it("não avisa com uma chamada atendida, com poucas chamadas ou com chamadas antigas", () => {
        expect(findRecentFailures([call(5, false), call(10, true), call(20, false)], NOW)).toEqual([])
        expect(findRecentFailures([call(5, false), call(10, false)], NOW)).toEqual([])
        expect(findRecentFailures([call(3000, false), call(4000, false), call(5000, false)], NOW)).toEqual([])
    })
})

describe("findAttention e asrTone", () => {
    const summary = (attempts: number, asr: number) =>
        ({ byTrunk: [{ trunkId: "t1", trunkName: "Operadora B", attempts, asr }] }) as unknown as MetricsSummary

    it("sinaliza operadora com ASR baixo e tentativas suficientes", () => {
        expect(findAttention(summary(5, 0.1))).toHaveLength(1)
        expect(findAttention(summary(2, 0.1))).toEqual([])
        expect(findAttention(summary(5, 0.8))).toEqual([])
    })

    it("dá cor ao ASR só com tentativas suficientes", () => {
        expect(asrTone(0.9, 10)).toBe("success")
        expect(asrTone(0.4, 10)).toBe("warning")
        expect(asrTone(0.1, 10)).toBe("danger")
        expect(asrTone(0, 1)).toBeNull()
    })
})

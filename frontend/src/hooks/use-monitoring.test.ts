// Helpers do monitoramento: duração curta, checagem velha (worker parado) e aviso de tronco caído.
import { describe, expect, test } from "vitest"
import {
    availabilityTone,
    findTrunksDown,
    formatAvailability,
    formatSpan,
    isMassDrop,
    isStale,
    type MonitoringOverview,
} from "./use-monitoring"

describe("formatSpan", () => {
    test("escolhe a maior unidade", () => {
        expect(formatSpan(45)).toBe("45 s")
        expect(formatSpan(125)).toBe("2 min")
        expect(formatSpan(7300)).toBe("2 h")
        expect(formatSpan(200000)).toBe("2 d")
    })
})

describe("isStale", () => {
    const now = Date.parse("2026-12-04T20:00:00Z")
    test("nunca checou ou checou há mais de 1 min é velho", () => {
        expect(isStale(null, now)).toBe(true)
        expect(isStale("2026-12-04T19:58:00Z", now)).toBe(true)
    })
    test("checagem recente não é velha", () => {
        expect(isStale("2026-12-04T19:59:50Z", now)).toBe(false)
    })
})

describe("findTrunksDown", () => {
    const trunk = (id: string, state: "up" | "down" | null) => ({
        id,
        name: `T-${id}`,
        host: "10.0.0.1",
        port: 5060,
        state,
        since: "2026-12-04T19:00:00Z",
        checkedAt: "2026-12-04T19:59:50Z",
    })
    test("só os caídos viram aviso", () => {
        const overview = {
            trunks: [trunk("a", "up"), trunk("b", "down"), trunk("c", null)],
            extensions: { online: 0, offline: 0, total: 0 },
            lastCheckAt: null,
        } as MonitoringOverview
        const issues = findTrunksDown(overview)
        expect(issues).toHaveLength(1)
        expect(issues[0]?.title).toBe("T-b is down")
    })
    test("sem dados não há aviso", () => {
        expect(findTrunksDown(null)).toEqual([])
    })
})

describe("isMassDrop", () => {
    test("exige 3 ou mais offline e pelo menos metade da empresa", () => {
        expect(isMassDrop({ offline: 3, total: 6 })).toBe(true)
        expect(isMassDrop({ offline: 2, total: 2 })).toBe(false)
        expect(isMassDrop({ offline: 3, total: 10 })).toBe(false)
    })
})

describe("disponibilidade", () => {
    test("formata no idioma ativo (en nos testes) e escolhe o tom", () => {
        expect(formatAvailability(99.9)).toBe("99.9%")
        expect(formatAvailability(null)).toBe("-")
        expect(availabilityTone(100)).toBe("success")
        expect(availabilityTone(97)).toBe("warning")
        expect(availabilityTone(80)).toBe("danger")
        expect(availabilityTone(null)).toBe("neutral")
    })
})

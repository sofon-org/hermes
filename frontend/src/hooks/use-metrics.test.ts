// Testes da lógica pura das métricas: intervalo do período e formatação dos números.
import { describe, expect, it } from "vitest"
import { formatDuration, formatPercent, periodRange } from "./use-metrics"

describe("periodRange", () => {
    const now = new Date(2026, 10, 25, 15, 30)

    it("hoje começa à meia-noite local", () => {
        expect(new Date(periodRange("today", now).from)).toEqual(new Date(2026, 10, 25, 0, 0))
    })

    it("24 h e 7 dias voltam o intervalo exato até agora", () => {
        const day = periodRange("24h", now)
        expect(new Date(day.to).getTime() - new Date(day.from).getTime()).toBe(24 * 3_600_000)
        expect(new Date(periodRange("7d", now).from)).toEqual(new Date(2026, 10, 18, 15, 30))
    })
})

describe("formatação", () => {
    it("percentual com o formato do idioma e duração em m:ss ou h:mm:ss", () => {
        expect(formatPercent(0.6543)).toBe("65.4%")
        expect(formatDuration(75)).toBe("1:15")
        expect(formatDuration(3725)).toBe("1:02:05")
    })
})

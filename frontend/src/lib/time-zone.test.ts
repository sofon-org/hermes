import { describe, expect, it } from "vitest"
import { dateToZonedLocal, timeZoneIds, zonedLocalToDate } from "./time-zone"

describe("time-zone", () => {
    it("converte o relógio de Manaus para o instante real", () => {
        expect(zonedLocalToDate("2026-12-05T12:10", "America/Manaus").toISOString()).toBe("2026-12-05T16:10:00.000Z")
    })

    it("converte o instante de volta para o relógio do fuso", () => {
        const instant = new Date("2026-12-05T16:10:00Z")
        expect(dateToZonedLocal(instant, "America/Manaus")).toBe("2026-12-05T12:10")
        expect(dateToZonedLocal(instant, "America/Sao_Paulo")).toBe("2026-12-05T13:10")
    })

    it("texto inválido dá Invalid Date", () => {
        expect(Number.isNaN(zonedLocalToDate("lixo", "America/Sao_Paulo").getTime())).toBe(true)
    })

    it("lista começa pelos fusos brasileiros", () => {
        expect(timeZoneIds()[0]).toBe("America/Sao_Paulo")
    })
})

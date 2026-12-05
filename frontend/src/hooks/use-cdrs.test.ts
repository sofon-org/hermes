// Testes da lógica pura dos CDRs: rótulo do motivo, validação do período e montagem dos parâmetros.
import { describe, expect, it } from "vitest"
import {
    buildCdrFilterParams,
    cdrReasonLabel,
    lastHoursRange,
    parseCdrSearch,
    rangeError,
    sanitizeNumber,
} from "./use-cdrs"

describe("cdrReasonLabel", () => {
    it("traduz os pares SIP e Q.850 conhecidos", () => {
        expect(cdrReasonLabel(480, 20)).toBe("Conta offline")
        expect(cdrReasonLabel(503, 38)).toBe("Operadoras falharam")
        expect(cdrReasonLabel(503, 34)).toBe("Limite de canais")
    })

    it("devolve null sem Q.850 ou para par desconhecido", () => {
        expect(cdrReasonLabel(200, null)).toBeNull()
        expect(cdrReasonLabel(500, 99)).toBeNull()
    })
})

describe("rangeError", () => {
    it("aceita 24 horas e recusa fim antes do início e mais de 31 dias", () => {
        const { from, to } = lastHoursRange(24, new Date(2026, 10, 25, 12, 0))
        expect(rangeError(from, to)).toBeNull()
        expect(rangeError(to, from)).toMatch(/antes do fim/)
        expect(rangeError("2026-10-01T00:00", "2026-11-05T00:00")).toMatch(/31 dias/)
        expect(rangeError("", to)).toMatch(/Informe/)
    })
})

describe("buildCdrFilterParams", () => {
    const base = {
        from: "2026-11-24T10:00",
        to: "2026-11-25T10:00",
        tenantId: "all",
        trunkId: "all",
        direction: "all",
        result: "all",
        number: "",
    } as const

    it("omite filtros em 'todos' e manda o período em ISO", () => {
        const params = buildCdrFilterParams(base)
        expect(params.from).toBe(new Date("2026-11-24T10:00").toISOString())
        expect(params).toMatchObject({
            tenantId: undefined,
            direction: undefined,
            answered: undefined,
            number: undefined,
        })
    })

    it("converte resultado em answered e repassa os demais", () => {
        const params = buildCdrFilterParams({
            ...base,
            tenantId: "t1",
            direction: "inbound",
            result: "failed",
            number: "+5511",
        })
        expect(params).toMatchObject({ tenantId: "t1", direction: "inbound", answered: false, number: "+5511" })
        expect(buildCdrFilterParams({ ...base, result: "answered" }).answered).toBe(true)
        expect(buildCdrFilterParams({ ...base, trunkId: "tr1" }).trunkId).toBe("tr1")
    })
})

describe("sanitizeNumber", () => {
    it("mantém dígitos e um + inicial", () => {
        expect(sanitizeNumber("+55 (11) 9-8888")).toBe("+551198888")
        expect(sanitizeNumber("1+2")).toBe("12")
    })
})

describe("parseCdrSearch", () => {
    it("lê os filtros válidos da URL", () => {
        expect(
            parseCdrSearch({
                from: "2026-11-24T10:00",
                to: "2026-11-25T10:00",
                tenant: "t1",
                trunk: "k1",
                direction: "outbound",
                result: "failed",
                number: "+55 (11) 9999",
                page: "3",
            }),
        ).toEqual({
            from: "2026-11-24T10:00",
            to: "2026-11-25T10:00",
            tenant: "t1",
            trunk: "k1",
            direction: "outbound",
            result: "failed",
            number: "+55119999",
            page: 3,
        })
    })

    it("ignora valor inválido ou padrão", () => {
        expect(
            parseCdrSearch({ from: "ontem", direction: "x", result: "all", page: "1", number: "abc", tenant: "" }),
        ).toEqual({})
        expect(parseCdrSearch({ page: "-2" })).toEqual({})
    })
})

// Testes da formatação em R$, do schema do formulário de tarifa, dos payloads e da leitura do CSV de importação.
import { describe, expect, it } from "vitest"
import {
    billingLabel,
    formatCost,
    MAX_IMPORT_ROWS,
    parseCost,
    parseRatesCsv,
    toCreateRatePayload,
    toUpdateRatePayload,
    trunkRateFormSchema,
    trunkRateToForm,
} from "./use-trunk-rates"

const plain = (text: string) => text.replace(/ /g, " ")

describe("formatCost", () => {
    it("usa 2 casas e até 6 quando o valor precisa", () => {
        expect(plain(formatCost(0.05))).toBe("R$ 0,05")
        expect(plain(formatCost(0.045))).toBe("R$ 0,045")
        expect(plain(formatCost(0.000123))).toBe("R$ 0,000123")
        expect(plain(formatCost(0))).toBe("R$ 0,00")
    })

    it("nulo e indefinido viram traço", () => {
        expect(formatCost(null)).toBe("-")
        expect(formatCost(undefined)).toBe("-")
    })
})

describe("parseCost", () => {
    it("aceita vírgula e ponto e recusa sinal, lixo e mais de 6 casas", () => {
        expect(parseCost("0,045")).toBe(0.045)
        expect(parseCost(" 1.5 ")).toBe(1.5)
        expect(parseCost("-1")).toBeNaN()
        expect(parseCost("abc")).toBeNaN()
        expect(parseCost("0,1234567")).toBeNaN()
    })
})

describe("trunkRateFormSchema", () => {
    const base = {
        prefix: "5511",
        costPerMinute: "0,05",
        incrementSeconds: "6",
        minSeconds: "30",
        connectionFee: "0,01",
    }

    it("aceita um formulário válido, com + no prefixo e incremento vazio", () => {
        expect(trunkRateFormSchema.safeParse(base).success).toBe(true)
        expect(trunkRateFormSchema.safeParse({ ...base, prefix: "+5511", incrementSeconds: "" }).success).toBe(true)
    })

    it("recusa prefixo, custo e incremento inválidos", () => {
        const result = trunkRateFormSchema.safeParse({
            prefix: "55a",
            costPerMinute: "x",
            incrementSeconds: "0",
            minSeconds: "-1",
            connectionFee: "x",
        })
        expect(result.error?.issues.map((i) => i.path[0])).toEqual([
            "prefix",
            "costPerMinute",
            "incrementSeconds",
            "minSeconds",
            "connectionFee",
        ])
        expect(trunkRateFormSchema.safeParse({ ...base, costPerMinute: "1000000" }).success).toBe(false)
        expect(trunkRateFormSchema.safeParse({ ...base, incrementSeconds: "3601" }).success).toBe(false)
        expect(trunkRateFormSchema.safeParse({ ...base, minSeconds: "3601" }).success).toBe(false)
    })

    it("mínimo e taxa vazios valem zero", () => {
        expect(trunkRateFormSchema.safeParse({ ...base, minSeconds: "", connectionFee: "" }).success).toBe(true)
    })
})

describe("payloads", () => {
    it("tira o + do prefixo, converte o custo e usa 1 s quando o incremento está vazio", () => {
        const form = {
            prefix: " +5511 ",
            costPerMinute: "0,045",
            incrementSeconds: "",
            minSeconds: "",
            connectionFee: "",
        }
        const expected = { prefix: "5511", costPerMinute: 0.045, incrementSeconds: 1, minSeconds: 0, connectionFee: 0 }
        expect(toCreateRatePayload(form)).toEqual(expected)
        expect(toUpdateRatePayload(form)).toEqual(expected)
    })

    it("30/6 vira mínimo 30 e incremento 6, com taxa por discagem", () => {
        const form = {
            prefix: "5511",
            costPerMinute: "0,05",
            incrementSeconds: "6",
            minSeconds: "30",
            connectionFee: "0,01",
        }
        expect(toCreateRatePayload(form)).toMatchObject({ minSeconds: 30, incrementSeconds: 6, connectionFee: 0.01 })
        expect(billingLabel(30, 6)).toBe("30/6")
        expect(billingLabel(0, 6)).toBe("6 s")
    })

    it("trunkRateToForm usa vírgula decimal e padrão para criar", () => {
        expect(trunkRateToForm(null)).toEqual({
            prefix: "",
            costPerMinute: "",
            incrementSeconds: "1",
            minSeconds: "0",
            connectionFee: "0",
        })
    })
})

describe("parseRatesCsv", () => {
    it("lê ponto e vírgula, ignora cabeçalho e linhas em branco e mantém o custo como texto", () => {
        const { rows, error } = parseRatesCsv("prefixo;custo;incremento\r\n5511;0,045;6;30;0,01\n\n+5521;0,052\n")
        expect(error).toBeNull()
        expect(rows).toEqual([
            { prefix: "5511", costPerMinute: "0,045", incrementSeconds: "6", minSeconds: "30", connectionFee: "0,01" },
            { prefix: "+5521", costPerMinute: "0,052" },
        ])
    })

    it("aceita tab e vírgula como separador e tira aspas", () => {
        expect(parseRatesCsv("5511\t0.05\t1").rows).toEqual([
            { prefix: "5511", costPerMinute: "0.05", incrementSeconds: "1" },
        ])
        expect(parseRatesCsv('"5511","0.05"').rows).toEqual([{ prefix: "5511", costPerMinute: "0.05" }])
    })

    it("erra com texto vazio, só cabeçalho e mais de 10 mil linhas", () => {
        expect(parseRatesCsv("  \n").error).not.toBeNull()
        expect(parseRatesCsv("prefixo;custo").error).not.toBeNull()
        const big = Array.from({ length: MAX_IMPORT_ROWS + 1 }, (_, i) => `${i};0,1`).join("\n")
        expect(parseRatesCsv(big).error).toContain("10000")
    })
})

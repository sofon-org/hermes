// Testes do campo de prefixos bloqueados e do trecho de payload.
import { describe, expect, it } from "vitest"
import { blockedPrefixesField, parsePrefixes, prefixesPayload, prefixesToForm } from "./prefixes"

describe("blockedPrefixesField", () => {
    it("aceita vazio e lista separada por vírgula, espaço ou linha", () => {
        expect(blockedPrefixesField.safeParse("").success).toBe(true)
        expect(parsePrefixes("55900, 5511987\n3")).toEqual(["55900", "5511987", "3"])
    })

    it("recusa +, letras, mais de 15 dígitos, repetido e mais de 20", () => {
        for (const bad of ["+55", "55a", "1234567890123456", "55, 55"]) {
            expect(blockedPrefixesField.safeParse(bad).success).toBe(false)
        }
        const many = Array.from({ length: 21 }, (_, i) => i + 1).join(",")
        expect(blockedPrefixesField.safeParse(many).success).toBe(false)
    })
})

describe("payload", () => {
    it("sem permissão de editar, o campo fica de fora", () => {
        expect(prefixesToForm(["55"], false)).toBeUndefined()
        expect(prefixesPayload({})).toEqual({})
    })

    it("vazio limpa a lista", () => {
        expect(prefixesPayload({ blockedPrefixes: "" })).toEqual({ blockedPrefixes: [] })
        expect(prefixesPayload({ blockedPrefixes: "55, 11" })).toEqual({ blockedPrefixes: ["55", "11"] })
    })
})

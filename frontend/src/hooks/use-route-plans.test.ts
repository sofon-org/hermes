// Testes do schema do formulário de plano de rota.
import { describe, expect, it } from "vitest"
import { routePlanFormSchema, routePlanToForm } from "./use-route-plans"

describe("routePlanFormSchema", () => {
    it("aceita nome e apara espaços", () => {
        expect(routePlanFormSchema.parse({ name: "  Padrao " }).name).toBe("Padrao")
    })

    it("recusa nome vazio ou acima de 100 caracteres", () => {
        expect(routePlanFormSchema.safeParse({ name: "" }).success).toBe(false)
        expect(routePlanFormSchema.safeParse({ name: "x".repeat(101) }).success).toBe(false)
    })

    it("form vazio na criação", () => {
        expect(routePlanToForm(null)).toEqual({ name: "" })
    })
})

// Testes do schema do formulário de grupo de tronco, do payload e da reordenação.
import { describe, expect, it } from "vitest"
import { moveItem, toTrunkGroupPayload, trunkGroupFormSchema, trunkGroupToForm } from "./use-trunk-groups"

describe("trunkGroupFormSchema", () => {
    it("aceita nome e ao menos um tronco", () => {
        expect(trunkGroupFormSchema.safeParse({ name: "Fixo", trunkIds: ["a"], ordering: "manual" }).success).toBe(true)
    })

    it("recusa grupo sem troncos, repetido ou sem nome", () => {
        expect(trunkGroupFormSchema.safeParse({ name: "Fixo", trunkIds: [], ordering: "manual" }).success).toBe(false)
        expect(trunkGroupFormSchema.safeParse({ name: "Fixo", trunkIds: ["a", "a"], ordering: "manual" }).success).toBe(
            false,
        )
        expect(trunkGroupFormSchema.safeParse({ name: " ", trunkIds: ["a"], ordering: "manual" }).success).toBe(false)
    })

    it("exige ordenação válida", () => {
        expect(trunkGroupFormSchema.safeParse({ name: "X", trunkIds: ["a"], ordering: "lowest_cost" }).success).toBe(
            true,
        )
        expect(trunkGroupFormSchema.safeParse({ name: "X", trunkIds: ["a"], ordering: "random" }).success).toBe(true)
        expect(trunkGroupFormSchema.safeParse({ name: "X", trunkIds: ["a"], ordering: "roundrobin" }).success).toBe(
            false,
        )
        expect(trunkGroupFormSchema.safeParse({ name: "X", trunkIds: ["a"] }).success).toBe(false)
    })

    it("recusa mais de 20 troncos", () => {
        const ids = Array.from({ length: 21 }, (_, i) => `t${i}`)
        expect(trunkGroupFormSchema.safeParse({ name: "X", trunkIds: ids, ordering: "manual" }).success).toBe(false)
    })
})

describe("payload e form", () => {
    it("o form ordena os troncos por posição e o payload mantém a ordem", () => {
        const group = {
            id: "g",
            name: "Fixo",
            ordering: "lowest_cost" as const,
            createdAt: "",
            updatedAt: "",
            trunks: [
                { id: "b", name: "B", position: 1 },
                { id: "a", name: "A", position: 0 },
            ],
        }
        const form = trunkGroupToForm(group)
        expect(form.trunkIds).toEqual(["a", "b"])
        expect(toTrunkGroupPayload(form)).toEqual({ name: "Fixo", trunkIds: ["a", "b"], ordering: "lowest_cost" })
        expect(trunkGroupToForm(null).ordering).toBe("manual")
    })
})

describe("moveItem", () => {
    it("sobe e desce, respeitando as bordas", () => {
        expect(moveItem(["a", "b", "c"], 1, -1)).toEqual(["b", "a", "c"])
        expect(moveItem(["a", "b", "c"], 1, 1)).toEqual(["a", "c", "b"])
        expect(moveItem(["a", "b"], 0, -1)).toEqual(["a", "b"])
        expect(moveItem(["a", "b"], 1, 1)).toEqual(["a", "b"])
    })
})

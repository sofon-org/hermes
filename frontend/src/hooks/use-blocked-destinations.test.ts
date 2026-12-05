// Testes do schema do formulário de destino bloqueado e da busca no cliente.
import { describe, expect, it } from "vitest"
import {
    type BlockedDestination,
    blockedDestinationFormSchema,
    filterBlockedDestinations,
} from "./use-blocked-destinations"

describe("blockedDestinationFormSchema", () => {
    it("aceita prefixo numérico e descrição", () => {
        expect(blockedDestinationFormSchema.safeParse({ prefix: "55900", description: "Premium" }).success).toBe(true)
    })

    it("recusa prefixo vazio, com + ou longo demais, e descrição vazia", () => {
        expect(blockedDestinationFormSchema.safeParse({ prefix: "", description: "x" }).success).toBe(false)
        expect(blockedDestinationFormSchema.safeParse({ prefix: "+55", description: "x" }).success).toBe(false)
        expect(blockedDestinationFormSchema.safeParse({ prefix: "1".repeat(33), description: "x" }).success).toBe(false)
        expect(blockedDestinationFormSchema.safeParse({ prefix: "55", description: " " }).success).toBe(false)
    })
})

describe("filterBlockedDestinations", () => {
    const items: BlockedDestination[] = [
        { id: "1", prefix: "55900", description: "Serviços premium", createdAt: "" },
        { id: "2", prefix: "1809", description: "Caribe", createdAt: "" },
    ]

    it("filtra por prefixo e por descrição", () => {
        expect(filterBlockedDestinations(items, "559")).toHaveLength(1)
        expect(filterBlockedDestinations(items, "CARIBE")).toHaveLength(1)
        expect(filterBlockedDestinations(items, "")).toHaveLength(2)
    })
})

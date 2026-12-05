// Testes do schema do formulário de rota de saída e dos payloads enviados à API.
import { describe, expect, it } from "vitest"
import { outboundRouteFormSchema, outboundRouteToForm, toOutboundRoutePayload } from "./use-outbound-routes"

const base = { ...outboundRouteToForm(null), name: "Brasil", prefix: "55", trunkGroupId: "g1" }

describe("outboundRouteFormSchema", () => {
    it("aceita rota válida e prefixo vazio", () => {
        expect(outboundRouteFormSchema.safeParse(base).success).toBe(true)
        expect(outboundRouteFormSchema.safeParse({ ...base, prefix: "" }).success).toBe(true)
    })

    it("recusa prefixo com não dígitos ou com +", () => {
        expect(outboundRouteFormSchema.safeParse({ ...base, prefix: "+55" }).success).toBe(false)
        expect(outboundRouteFormSchema.safeParse({ ...base, prefix: "5a" }).success).toBe(false)
    })

    it("exige grupo e prioridade de 0 a 1000", () => {
        expect(outboundRouteFormSchema.safeParse({ ...base, trunkGroupId: "" }).success).toBe(false)
        expect(outboundRouteFormSchema.safeParse({ ...base, priority: "1001" }).success).toBe(false)
        expect(outboundRouteFormSchema.safeParse({ ...base, priority: "-1" }).success).toBe(false)
    })
})

describe("payload", () => {
    it("converte a prioridade para número", () => {
        expect(toOutboundRoutePayload({ ...base, priority: "10" })).toEqual({
            name: "Brasil",
            prefix: "55",
            trunkGroupId: "g1",
            priority: 10,
        })
    })
})

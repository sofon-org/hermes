// Testes do schema do formulário de DID e dos payloads enviados à API.
import { describe, expect, it } from "vitest"
import {
    didFormSchema,
    didToForm,
    releasePayload,
    STOCK,
    toDidAssignPayload,
    toDidCreatePayload,
    toDidUpdatePayload,
} from "./use-dids"

const base = { ...didToForm(null, "t1"), number: "+5511912345678", destinationSipAccountId: "acc1" }

describe("didFormSchema", () => {
    it("aceita o + e remove do número", () => {
        expect(didFormSchema.parse(base).number).toBe("5511912345678")
    })

    it("recusa número curto, conta SIP vazia e IP inválido", () => {
        expect(didFormSchema.safeParse({ ...base, number: "123" }).success).toBe(false)
        expect(didFormSchema.safeParse({ ...base, destinationSipAccountId: "" }).success).toBe(false)
        const ip = { ...base, destinationType: "ip" as const }
        expect(didFormSchema.safeParse(ip).success).toBe(false)
        expect(didFormSchema.safeParse({ ...ip, destinationAddress: "10.0.0.999" }).success).toBe(false)
        expect(
            didFormSchema.safeParse({ ...ip, destinationAddress: "10.0.0.5", destinationPort: "70000" }).success,
        ).toBe(false)
    })
})

describe("payloads", () => {
    it("destino conta SIP zera endereço e porta", () => {
        const form = didFormSchema.parse({ ...base, destinationAddress: "1.1.1.1", destinationPort: "5060" })
        expect(toDidCreatePayload(form)).toEqual({
            number: "5511912345678",
            tenantId: "t1",
            destinationType: "sip_account",
            destinationSipAccountId: "acc1",
            destinationAddress: null,
            destinationPort: null,
        })
    })

    it("edição para IP manda o bloco inteiro, sem número e tenant", () => {
        const form = didFormSchema.parse({
            ...base,
            destinationType: "ip",
            destinationAddress: "10.0.0.5",
            destinationPort: "5070",
        })
        expect(toDidUpdatePayload(form)).toEqual({
            destinationType: "ip",
            destinationSipAccountId: null,
            destinationAddress: "10.0.0.5",
            destinationPort: 5070,
        })
    })
})

describe("estoque", () => {
    it("criar sem tenant manda só o número, sem destino", () => {
        const form = didFormSchema.parse({ ...base, tenantId: STOCK, destinationSipAccountId: "" })
        expect(toDidCreatePayload(form)).toEqual({ number: "5511912345678", tenantId: null })
    })

    it("atribuir manda tenant e o destino inteiro", () => {
        const form = didFormSchema.parse(base)
        expect(toDidAssignPayload(form)).toMatchObject({ tenantId: "t1", destinationType: "sip_account" })
    })

    it("devolver ao estoque manda tenantId nulo", () => {
        expect(releasePayload).toEqual({ tenantId: null })
    })
})

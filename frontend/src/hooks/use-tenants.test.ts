// Testes do schema do formulário de tenant e do payload enviado à API.
import { describe, expect, it } from "vitest"
import { tenantFormSchema, tenantToForm, toTenantPayload } from "./use-tenants"

const base = {
    ...tenantToForm(null),
    name: "Empresa X",
    sipDomain: "empresax.sip.exemplo.com.br",
    routePlanId: "plan1",
}

describe("tenantFormSchema", () => {
    it("aceita um tenant válido", () => {
        expect(tenantFormSchema.safeParse(base).success).toBe(true)
    })

    it("recusa domínio inválido e plano vazio", () => {
        const result = tenantFormSchema.safeParse({ ...base, sipDomain: "semponto", routePlanId: "" })
        expect(result.error?.issues.map((i) => i.path[0])).toEqual(["sipDomain", "routePlanId"])
    })

    it("recusa canais acima de 10000 e contrato com zero", () => {
        expect(tenantFormSchema.safeParse({ ...base, maxInbound: "10001" }).success).toBe(false)
        expect(tenantFormSchema.safeParse({ ...base, ixcContractId: "0" }).success).toBe(false)
    })
})

describe("toTenantPayload", () => {
    it("converte números e contrato vazio vira null", () => {
        expect(toTenantPayload(base)).toMatchObject({ maxInbound: 10, maxOutbound: 10, ixcContractId: null })
        expect(toTenantPayload({ ...base, ixcContractId: "42" }).ixcContractId).toBe(42)
    })
})

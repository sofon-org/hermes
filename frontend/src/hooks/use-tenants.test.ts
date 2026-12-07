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

    it("teto de minutos vazio vira null e preenchido vira número", () => {
        expect(toTenantPayload(base).maxDailyMinutes).toBeNull()
        expect(toTenantPayload({ ...base, maxDailyMinutes: "120" }).maxDailyMinutes).toBe(120)
        expect(tenantFormSchema.safeParse({ ...base, maxDailyMinutes: "0" }).success).toBe(false)
        expect(tenantFormSchema.safeParse({ ...base, maxDailyMinutes: "1000001" }).success).toBe(false)
    })

    it("CPS vira número e limite por minuto vazio vira null (só alerta)", () => {
        expect(toTenantPayload(base)).toMatchObject({ maxCps: 10, maxCallsPerMinute: null })
        expect(toTenantPayload({ ...base, maxCps: "25", maxCallsPerMinute: "60" })).toMatchObject({
            maxCps: 25,
            maxCallsPerMinute: 60,
        })
    })
})

describe("limites de uso do tenant", () => {
    it("aceita CPS 0 (sem teto), recusa acima de 10000 e limite por minuto fora de 1 a 100000", () => {
        expect(tenantFormSchema.safeParse({ ...base, maxCps: "0" }).success).toBe(true)
        for (const patch of [{ maxCps: "10001" }, { maxCallsPerMinute: "0" }, { maxCallsPerMinute: "100001" }]) {
            expect(tenantFormSchema.safeParse({ ...base, ...patch }).success).toBe(false)
        }
        expect(tenantFormSchema.safeParse({ ...base, maxCallsPerMinute: "" }).success).toBe(true)
    })
})

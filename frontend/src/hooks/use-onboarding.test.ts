// Testes do cadastro guiado: sugestão de domínio e validação do fluxo por passo.
import { describe, expect, it } from "vitest"
import { onboardingDefaults, onboardingSchema, suggestDomain } from "./use-onboarding"
import { toTenantPayload } from "./use-tenants"

const valid = {
    ...onboardingDefaults,
    name: "Empresa X",
    sipDomain: "empresax.voip.exemplo.com.br",
    routePlanId: "plan1",
    areaCode: "11",
    didMode: "skip" as const,
}

describe("suggestDomain", () => {
    it("tira acento e espaço do nome e usa o sufixo dos domínios existentes", () => {
        expect(suggestDomain("Padaria São João", ["empresax.voip.exemplo.com.br"])).toBe(
            "padariasaojoao.voip.exemplo.com.br",
        )
    })

    it("não sugere sem nome ou sem domínio de referência", () => {
        expect(suggestDomain("", ["a.voip.exemplo.com.br"])).toBe("")
        expect(suggestDomain("Empresa", [])).toBe("")
    })
})

describe("onboardingSchema", () => {
    it("leva limites, fuso e restrições da empresa para o payload de criação", () => {
        const form = onboardingSchema.parse({
            ...valid,
            maxCps: "20",
            maxDailyMinutes: "300",
            allowInternational: true,
            blockedPrefixes: "55900",
        })
        expect(toTenantPayload(form)).toMatchObject({
            maxCps: 20,
            maxCallsPerMinute: null,
            maxDailyMinutes: 300,
            allowInternational: true,
            blockedPrefixes: ["55900"],
            timezone: "America/Sao_Paulo",
        })
    })

    it("aceita o fluxo com o número para depois", () => {
        expect(onboardingSchema.safeParse(valid).success).toBe(true)
    })

    it("número do estoque exige escolher o número", () => {
        const result = onboardingSchema.safeParse({ ...valid, didMode: "stock", stockDidId: "" })
        expect(result.error?.issues.map((i) => i.path[0])).toEqual(["stockDidId"])
        expect(onboardingSchema.safeParse({ ...valid, didMode: "stock", stockDidId: "did1" }).success).toBe(true)
    })

    it("número novo precisa ser E.164 e aceita o +", () => {
        expect(onboardingSchema.safeParse({ ...valid, didMode: "new", newNumber: "123" }).success).toBe(false)
        expect(onboardingSchema.safeParse({ ...valid, didMode: "new", newNumber: "+5511912345678" }).success).toBe(true)
    })

    it("recusa DDD, usuário e domínio inválidos", () => {
        const result = onboardingSchema.safeParse({ ...valid, areaCode: "1", username: "a", sipDomain: "x" })
        expect(result.error?.issues.map((i) => i.path[0]).sort()).toEqual(["areaCode", "sipDomain", "username"])
    })
})

import { describe, expect, it } from "vitest"
import { bootstrapDefaults, bootstrapFormSchema, toBootstrapPayload } from "./use-bootstrap"

const valid = {
    ...bootstrapDefaults,
    name: "Maria",
    email: "Maria@Empresa.com",
    password: "senha-bem-longa-1",
    confirmPassword: "senha-bem-longa-1",
    sipBaseDomain: "VOIP.exemplo.com.br",
}

describe("bootstrapFormSchema", () => {
    it("aceita e normaliza e-mail e domínio", () => {
        const parsed = bootstrapFormSchema.parse(valid)
        expect(parsed.email).toBe("maria@empresa.com")
        expect(parsed.sipBaseDomain).toBe("voip.exemplo.com.br")
    })

    it("recusa senha curta e senhas diferentes", () => {
        expect(bootstrapFormSchema.safeParse({ ...valid, password: "curta", confirmPassword: "curta" }).success).toBe(
            false,
        )
        expect(bootstrapFormSchema.safeParse({ ...valid, confirmPassword: "outra-senha-longa" }).success).toBe(false)
    })

    it("recusa domínio sem ponto", () => {
        expect(bootstrapFormSchema.safeParse({ ...valid, sipBaseDomain: "localhost" }).success).toBe(false)
    })

    it("o payload não leva a confirmação nem o token", () => {
        expect(Object.keys(toBootstrapPayload(bootstrapFormSchema.parse(valid))).sort()).toEqual([
            "email",
            "name",
            "password",
            "routePlanName",
            "sipBaseDomain",
        ])
    })
})

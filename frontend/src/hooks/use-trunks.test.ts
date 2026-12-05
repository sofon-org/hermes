// Testes do schema do formulário de tronco e dos payloads enviados à API.
import { describe, expect, it } from "vitest"
import { toCreatePayload, toUpdatePayload, trunkFormSchema, trunkToForm } from "./use-trunks"

const base = { ...trunkToForm(null), name: "Op X", host: "203.0.113.10" }

describe("trunkFormSchema", () => {
    it("aceita tronco por IP sem credencial", () => {
        expect(trunkFormSchema(true).safeParse(base).success).toBe(true)
    })

    it("REGISTER exige usuário, realm e, na criação, a senha", () => {
        const result = trunkFormSchema(true).safeParse({ ...base, authType: "register" })
        expect(result.error?.issues.map((i) => i.path[0])).toEqual(["username", "authRealm", "password"])
    })

    it("REGISTER na edição não exige a senha", () => {
        const form = { ...base, authType: "register" as const, username: "u", authRealm: "r.test" }
        expect(trunkFormSchema(false).safeParse(form).success).toBe(true)
    })

    it("recusa porta fora de 1 a 65535 e IP de entrada inválido", () => {
        expect(trunkFormSchema(true).safeParse({ ...base, port: "70000" }).success).toBe(false)
        expect(trunkFormSchema(true).safeParse({ ...base, inboundAddress: "999.1.1.1" }).success).toBe(false)
    })
})

describe("payloads", () => {
    it("criação por IP zera as credenciais e não envia status", () => {
        const payload = toCreatePayload({ ...base, username: "sobra", password: "sobra" })
        expect(payload).toMatchObject({ authType: "ip", username: null, authRealm: null, password: null, port: 5060 })
        expect(payload).not.toHaveProperty("status")
    })

    it("edição REGISTER sem senha não envia password", () => {
        const form = { ...base, authType: "register" as const, username: "u", authRealm: "r.test" }
        expect(toUpdatePayload(form)).not.toHaveProperty("password")
        expect(toUpdatePayload({ ...form, password: "nova" })).toMatchObject({ password: "nova" })
    })
})

// Testes do schema do formulário de conta SIP e dos payloads enviados à API.
import { describe, expect, it } from "vitest"
import {
    parseAddresses,
    sipAccountFormSchema,
    sipAccountToForm,
    toSipCreatePayload,
    toSipUpdatePayload,
} from "./use-sip-accounts"

const base = { ...sipAccountToForm(null), username: "1001", areaCode: "11" }

describe("sipAccountFormSchema", () => {
    it("aceita conta digest sem IPs", () => {
        expect(sipAccountFormSchema.safeParse(base).success).toBe(true)
    })

    it("conta por IP exige IP válido e sem repetição", () => {
        const ip = { ...base, authType: "ip" as const }
        expect(sipAccountFormSchema.safeParse(ip).success).toBe(false)
        expect(sipAccountFormSchema.safeParse({ ...ip, addresses: "999.1.1.1" }).success).toBe(false)
        expect(sipAccountFormSchema.safeParse({ ...ip, addresses: "1.1.1.1, 1.1.1.1" }).success).toBe(false)
        expect(sipAccountFormSchema.safeParse({ ...ip, addresses: "1.1.1.1\n2.2.2.2" }).success).toBe(true)
    })

    it("recusa DDD e usuário inválidos", () => {
        const result = sipAccountFormSchema.safeParse({ ...base, username: "a", areaCode: "01" })
        expect(result.error?.issues.map((i) => i.path[0])).toEqual(["username", "areaCode"])
    })
})

describe("payloads", () => {
    it("criação digest zera IPs e converte opcionais vazios em null", () => {
        expect(toSipCreatePayload({ ...base, addresses: "1.1.1.1" })).toMatchObject({
            username: "1001",
            authType: "digest",
            addresses: [],
            maxInbound: null,
            routePlanId: null,
            callerIdDidId: null,
        })
    })

    it("edição não envia usuário nem tipo", () => {
        const payload = toSipUpdatePayload({ ...base, authType: "ip", addresses: "1.1.1.1;2.2.2.2", maxOutbound: "5" })
        expect(payload).not.toHaveProperty("username")
        expect(payload).not.toHaveProperty("authType")
        expect(payload).toMatchObject({ addresses: ["1.1.1.1", "2.2.2.2"], maxOutbound: 5 })
    })

    it("parseAddresses aceita linhas, vírgulas e espaços", () => {
        expect(parseAddresses("1.1.1.1, 2.2.2.2\n3.3.3.3")).toEqual(["1.1.1.1", "2.2.2.2", "3.3.3.3"])
    })
})

describe("limites de uso da conta", () => {
    it("vazio herda o do tenant (null) e número vira número", () => {
        const form = { ...base, maxCps: "", maxCallsPerMinute: "30", maxDailyMinutes: "90" }
        expect(toSipUpdatePayload(form)).toMatchObject({ maxCps: null, maxCallsPerMinute: 30, maxDailyMinutes: 90 })
    })

    it("sem permissão de ver (admin do tenant), os limites ficam fora do payload", () => {
        const form = sipAccountToForm(null, false)
        expect(form.maxCps).toBeUndefined()
        const payload = toSipUpdatePayload({ ...base, ...form })
        expect(payload).not.toHaveProperty("maxCps")
        expect(payload).not.toHaveProperty("maxCallsPerMinute")
        expect(payload).not.toHaveProperty("maxDailyMinutes")
    })

    it("recusa CPS acima de 10000", () => {
        expect(sipAccountFormSchema.safeParse({ ...base, maxCps: "10001" }).success).toBe(false)
    })
})

import { describe, expect, it } from "vitest"
import { userFormSchema, userToForm } from "./use-users"

describe("userFormSchema", () => {
    it("normaliza o e-mail e aceita escopo vazio", () => {
        const parsed = userFormSchema.parse({
            role: "user",
            name: " Maria ",
            email: " MARIA@Empresa.com ",
            didIds: [],
            sipAccountIds: [],
        })
        expect(parsed.email).toBe("maria@empresa.com")
        expect(parsed.name).toBe("Maria")
    })

    it("recusa nome vazio e e-mail inválido", () => {
        expect(
            userFormSchema.safeParse({ role: "user", name: "", email: "a@b.co", didIds: [], sipAccountIds: [] })
                .success,
        ).toBe(false)
        expect(
            userFormSchema.safeParse({ role: "user", name: "x", email: "sem-arroba", didIds: [], sipAccountIds: [] })
                .success,
        ).toBe(false)
    })

    it("formulário novo começa vazio, sem acesso a nada", () => {
        expect(userToForm(null)).toEqual({ role: "user", name: "", email: "", didIds: [], sipAccountIds: [] })
    })
})

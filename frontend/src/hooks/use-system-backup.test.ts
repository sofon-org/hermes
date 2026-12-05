// Validação dos formulários de backup: senha mínima, confirmação igual e arquivo obrigatório no import.
import { describe, expect, it } from "vitest"
import { exportFormSchema, formatSize, importFormSchema } from "./use-system-backup"

describe("exportFormSchema", () => {
    it("aceita senha longa repetida igual", () => {
        expect(exportFormSchema.safeParse({ password: "senha-bem-longa", confirm: "senha-bem-longa" }).success).toBe(
            true,
        )
    })

    it("recusa senha curta e confirmação diferente", () => {
        expect(exportFormSchema.safeParse({ password: "curta", confirm: "curta" }).success).toBe(false)
        const result = exportFormSchema.safeParse({ password: "senha-bem-longa", confirm: "senha-bem-longB" })
        expect(result.success).toBe(false)
        expect(result.error?.issues[0]?.path).toEqual(["confirm"])
    })
})

describe("importFormSchema", () => {
    it("exige o arquivo e a senha", () => {
        const file = new File(["x"], "hermes.hbk")
        expect(importFormSchema.safeParse({ password: "senha-bem-longa", file }).success).toBe(true)
        expect(importFormSchema.safeParse({ password: "senha-bem-longa", file: null }).success).toBe(false)
        expect(importFormSchema.safeParse({ password: "curta", file }).success).toBe(false)
    })
})

describe("formatSize", () => {
    it("escolhe MB ou GB", () => {
        expect(formatSize(5 * 1024 ** 2)).toBe("5 MB")
        expect(formatSize(3 * 1024 ** 3)).toBe("3 GB")
    })
})

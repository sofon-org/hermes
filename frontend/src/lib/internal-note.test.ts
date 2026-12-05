import { describe, expect, it } from "vitest"
import { internalNoteField, notePayload, noteToForm } from "./internal-note"

describe("observação interna", () => {
    it("quem não pode ver não envia o campo", () => {
        expect(noteToForm("segredo", false)).toBeUndefined()
        expect(notePayload({ internalNote: undefined })).toEqual({})
    })

    it("vazio limpa (null) e texto vai aparado", () => {
        expect(noteToForm(null, true)).toBe("")
        expect(notePayload({ internalNote: "   " })).toEqual({ internalNote: null })
        expect(notePayload({ internalNote: " VIP " })).toEqual({ internalNote: "VIP" })
    })

    it("recusa mais de 1000 caracteres", () => {
        expect(internalNoteField.safeParse("a".repeat(1001)).success).toBe(false)
    })
})

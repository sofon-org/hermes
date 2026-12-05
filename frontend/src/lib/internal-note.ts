// Observação interna (só a equipe do provedor vê e escreve): limite igual ao da API e o trecho de payload.
import { z } from "zod"

export const INTERNAL_NOTE_MAX = 1000

// `undefined` = quem edita não pode ver o campo (admin do tenant): fica fora do payload, a API recusaria.
export const internalNoteField = z
    .string()
    .trim()
    .max(INTERNAL_NOTE_MAX, `Máximo de ${INTERNAL_NOTE_MAX} caracteres`)
    .optional()

export const noteToForm = (note: string | null | undefined, canSee: boolean) => (canSee ? (note ?? "") : undefined)

// Vazio limpa a observação (a API guarda null).
export const notePayload = (form: { internalNote?: string }) =>
    form.internalNote === undefined ? {} : { internalNote: form.internalNote.trim() || null }

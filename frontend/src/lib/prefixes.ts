// Prefixos de destino bloqueado (ADR-0025): texto separado por vírgula, espaço ou linha no formulário, lista na API.
// Limites iguais aos de backend/src/lib/domain/prefixes.ts: E.164 sem "+", 1 a 15 dígitos, até 20.
import { z } from "zod"

export const MAX_BLOCKED_PREFIXES = 20

export const parsePrefixes = (text: string) => text.split(/[\s,;]+/).filter(Boolean)

// `undefined` = quem edita não pode ver o campo: fica fora do payload (a API recusaria).
export const blockedPrefixesField = z
    .string()
    .superRefine((text, ctx) => {
        const list = parsePrefixes(text)
        const issue = (message: string) => ctx.addIssue({ code: "custom", message })
        if (list.length > MAX_BLOCKED_PREFIXES) return issue("shared:validation.prefixMax")
        if (list.some((prefix) => !/^\d{1,15}$/.test(prefix))) return issue("shared:validation.prefixDigits")
        if (new Set(list).size !== list.length) issue("shared:validation.prefixDuplicate")
    })
    .optional()

export const prefixesToForm = (list: string[] | undefined, canEdit: boolean) =>
    canEdit ? (list ?? []).join(", ") : undefined

export const prefixesPayload = (form: { blockedPrefixes?: string }) =>
    form.blockedPrefixes === undefined ? {} : { blockedPrefixes: parsePrefixes(form.blockedPrefixes) }

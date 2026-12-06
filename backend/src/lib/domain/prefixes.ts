// Prefixos de destino bloqueado de tenant e conta (ADR-0025): E.164 sem "+", até 15 dígitos, até 20 por dono.
// Os limites espelham o CHECK da migration 0023 (a view junta a lista num regex de até 512 caracteres).
import { z } from 'zod'

export const MAX_BLOCKED_PREFIXES = 20

export const blockedPrefixesSchema = z
    .array(
        z
            .string()
            .trim()
            .regex(/^\d{1,15}$/, 'validation.prefix_digits'),
    )
    .max(MAX_BLOCKED_PREFIXES)
    .refine((list) => new Set(list).size === list.length, 'validation.prefix_duplicate')

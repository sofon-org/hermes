// Inputs dos destinos bloqueados (prefixo E.164 sem "+").
import { z } from 'zod'
import { idSchema } from '../../../schemas/responses'

export const createBlockedDestinationSchema = z.strictObject({
    prefix: z
        .string()
        .trim()
        .regex(/^\d{1,32}$/, 'validation.prefix_digits'),
    description: z.string().trim().min(1).max(255),
})
export const blockedDestinationIdParamsSchema = z.object({ id: idSchema })

export type CreateBlockedDestinationInput = z.infer<typeof createBlockedDestinationSchema>

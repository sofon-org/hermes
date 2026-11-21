// Respostas dos destinos bloqueados.
import { z } from 'zod'

export const BlockedDestinationSchema = z.object({
    id: z.string(),
    prefix: z.string(),
    description: z.string(),
    createdAt: z.string(),
})

export const BlockedDestinationResponse = z.object({
    success: z.literal(true),
    message: z.string(),
    blockedDestination: BlockedDestinationSchema,
})
export const BlockedDestinationListResponse = z.object({
    success: z.literal(true),
    message: z.string(),
    blockedDestinations: z.array(BlockedDestinationSchema),
})

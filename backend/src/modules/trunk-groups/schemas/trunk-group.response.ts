// Respostas do módulo de grupos de tronco: os troncos na ordem de tentativa.
import { z } from 'zod'
import { trunkGroupOrderingEnum } from '../../../db/schema'
import { paginatedResponse } from '../../../schemas/responses'

export const TrunkGroupSchema = z.object({
    id: z.string(),
    name: z.string(),
    ordering: z.enum(trunkGroupOrderingEnum.enumValues),
    trunks: z.array(z.object({ id: z.string(), name: z.string(), position: z.number() })),
    createdAt: z.string(),
    updatedAt: z.string(),
})

export const TrunkGroupResponse = z.object({
    success: z.literal(true),
    message: z.string(),
    trunkGroup: TrunkGroupSchema,
})
export const TrunkGroupListResponse = paginatedResponse(TrunkGroupSchema)

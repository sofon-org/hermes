// Inputs do módulo de grupos de tronco. `trunkIds` é a lista ordenada (ordem de failover) e substitui a anterior inteira.
import { z } from 'zod'
import { idSchema, paginationQuery } from '../../../schemas/responses'

const trunkIds = z
    .array(idSchema)
    .min(1)
    .max(20)
    .refine((ids) => new Set(ids).size === ids.length, 'Tronco repetido no grupo')

export const createTrunkGroupSchema = z.strictObject({ name: z.string().trim().min(1).max(100), trunkIds })

export const updateTrunkGroupSchema = createTrunkGroupSchema
    .partial()
    .refine((input) => Object.keys(input).length > 0, 'Informe ao menos um campo para atualizar')

export const trunkGroupIdParamsSchema = z.object({ id: idSchema })
export const listTrunkGroupsQuerySchema = z.object({
    ...paginationQuery,
    search: z.string().trim().max(100).optional(),
})

export type CreateTrunkGroupInput = z.infer<typeof createTrunkGroupSchema>
export type UpdateTrunkGroupInput = z.infer<typeof updateTrunkGroupSchema>
export type ListTrunkGroupsQuery = z.infer<typeof listTrunkGroupsQuerySchema>

// Inputs do módulo de grupos de tronco. `trunkIds` é a lista ordenada (ordem de failover) e substitui a anterior inteira.
// `ordering`: manual segue a lista; lowest_cost ordena por rota pela tarifa do destino (a lista vira o desempate e o fallback);
// random embaralha os troncos a cada chamada.
import { z } from 'zod'
import { trunkGroupOrderingEnum } from '../../../db/schema'
import { idSchema, paginationQuery } from '../../../schemas/responses'

const trunkIds = z
    .array(idSchema)
    .min(1)
    .max(20)
    .refine((ids) => new Set(ids).size === ids.length, 'Tronco repetido no grupo')

const name = z.string().trim().min(1).max(100)
const ordering = z.enum(trunkGroupOrderingEnum.enumValues)

export const createTrunkGroupSchema = z.strictObject({ name, trunkIds, ordering: ordering.default('manual') })

// Edição nunca reaproveita o default do create: no Zod 4 ele valeria dentro do .partial() e o PATCH voltaria a ordenação para manual.
export const updateTrunkGroupSchema = z
    .strictObject({ name, trunkIds, ordering })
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

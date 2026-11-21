// Inputs dos planos de rota e das rotas de saída (prefixo E.164 sem "+" -> grupo de tronco).
import { z } from 'zod'
import { prefixSchema } from '../../../lib/domain/sip'
import { idSchema, paginationQuery } from '../../../schemas/responses'

export const createRoutePlanSchema = z.strictObject({ name: z.string().trim().min(1).max(100) })
export const updateRoutePlanSchema = createRoutePlanSchema
export const routePlanIdParamsSchema = z.object({ id: idSchema })
export const listRoutePlansQuerySchema = z.object({ ...paginationQuery, search: z.string().trim().max(100).optional() })

export const createOutboundRouteSchema = z.strictObject({
    name: z.string().trim().min(1).max(255),
    prefix: prefixSchema,
    trunkGroupId: idSchema,
    priority: z.number().int().min(0).max(1000).default(0),
})

export const updateOutboundRouteSchema = z
    .strictObject({
        name: z.string().trim().min(1).max(255),
        prefix: prefixSchema,
        trunkGroupId: idSchema,
        priority: z.number().int().min(0).max(1000),
    })
    .partial()
    .refine((input) => Object.keys(input).length > 0, 'Informe ao menos um campo para atualizar')

export const routePlanScopeParamsSchema = z.object({ routePlanId: idSchema })
export const outboundRouteParamsSchema = z.object({ routePlanId: idSchema, id: idSchema })

export type CreateRoutePlanInput = z.infer<typeof createRoutePlanSchema>
export type ListRoutePlansQuery = z.infer<typeof listRoutePlansQuerySchema>
export type CreateOutboundRouteInput = z.infer<typeof createOutboundRouteSchema>
export type UpdateOutboundRouteInput = z.infer<typeof updateOutboundRouteSchema>

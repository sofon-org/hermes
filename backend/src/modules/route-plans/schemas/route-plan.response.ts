// Respostas dos planos de rota e das rotas de saída.
import { z } from 'zod'
import { paginatedResponse } from '../../../schemas/responses'

export const RoutePlanSchema = z.object({
    id: z.string(),
    name: z.string(),
    createdAt: z.string(),
    updatedAt: z.string(),
})

export const OutboundRouteSchema = z.object({
    id: z.string(),
    routePlanId: z.string(),
    name: z.string(),
    prefix: z.string(),
    trunkGroupId: z.string(),
    priority: z.number(),
    createdAt: z.string(),
    updatedAt: z.string(),
})

export const RoutePlanResponse = z.object({ success: z.literal(true), message: z.string(), routePlan: RoutePlanSchema })
export const RoutePlanListResponse = paginatedResponse(RoutePlanSchema)
export const OutboundRouteResponse = z.object({
    success: z.literal(true),
    message: z.string(),
    route: OutboundRouteSchema,
})
export const OutboundRouteListResponse = z.object({
    success: z.literal(true),
    message: z.string(),
    routes: z.array(OutboundRouteSchema),
})

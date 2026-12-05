// Filtros do monitoramento.
import { z } from 'zod'
import { idSchema, paginationQuery } from '../../../schemas/responses'

export const listExtensionsQuerySchema = z.object({
    ...paginationQuery,
    state: z.enum(['online', 'offline']).optional(),
    tenantId: idSchema.optional(),
    search: z.string().trim().max(64).optional(),
})
export type ListExtensionsQuery = z.infer<typeof listExtensionsQuerySchema>

export const listEventsQuerySchema = z.object({
    ...paginationQuery,
    entityType: z.enum(['trunk', 'extension']).optional(),
})
export type ListEventsQuery = z.infer<typeof listEventsQuerySchema>

export const listTenantGroupsQuerySchema = z.object({
    ...paginationQuery,
    search: z.string().trim().max(64).optional(),
    // "true": só empresas com algum ramal offline
    problems: z.enum(['true', 'false']).optional(),
})
export type ListTenantGroupsQuery = z.infer<typeof listTenantGroupsQuerySchema>

export const unbanIpBodySchema = z.object({ ip: z.union([z.ipv4(), z.ipv6()]) })
export type UnbanIpBody = z.infer<typeof unbanIpBodySchema>

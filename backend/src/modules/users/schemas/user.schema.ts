// Inputs do módulo de usuários. A senha nunca é escolhida por quem administra: a API gera e devolve uma vez.
import { z } from 'zod'
import { userRoleEnum, userStatusEnum } from '../../../db/schema'
import { idSchema, paginationQuery } from '../../../schemas/responses'

export const createUserSchema = z.strictObject({
    email: z.email().trim().toLowerCase().max(255),
    name: z.string().trim().min(1).max(255),
    role: z.enum(userRoleEnum.enumValues),
    // obrigatório para admin e user, proibido para super_admin (o service confere)
    tenantId: idSchema.nullable().default(null),
})

export const updateUserSchema = z
    .strictObject({
        name: z.string().trim().min(1).max(255),
        status: z.enum(userStatusEnum.enumValues),
        role: z.enum(['admin', 'user']),
    })
    .partial()
    .refine((input) => Object.keys(input).length > 0, 'Informe ao menos um campo para atualizar')

export const userIdParamsSchema = z.object({ id: idSchema })

export const listUsersQuerySchema = z.object({
    ...paginationQuery,
    search: z.string().trim().max(100).optional(),
    tenantId: idSchema.optional(),
    role: z.enum(userRoleEnum.enumValues).optional(),
})

export type CreateUserInput = z.infer<typeof createUserSchema>
export type UpdateUserInput = z.infer<typeof updateUserSchema>
export type ListUsersQuery = z.infer<typeof listUsersQuerySchema>

// Respostas do módulo de usuários. Nunca carregam a senha nem o hash.
import { z } from 'zod'
import { userRoleEnum, userStatusEnum } from '../../../db/schema'
import { paginatedResponse } from '../../../schemas/responses'

export const UserSchema = z.object({
    id: z.string(),
    tenantId: z.string().nullable(),
    email: z.string(),
    name: z.string(),
    role: z.enum(userRoleEnum.enumValues),
    status: z.enum(userStatusEnum.enumValues),
    isOwner: z.boolean(),
    didIds: z.array(z.string()),
    sipAccountIds: z.array(z.string()),
    // só super_admin vê; para o tenant é sempre null
    internalNote: z.string().nullable(),
    lastLoginAt: z.string().nullable(),
    createdAt: z.string(),
    updatedAt: z.string(),
})

export const UserResponse = z.object({ success: z.literal(true), message: z.string(), user: UserSchema })
// Criar e redefinir senha devolvem a senha gerada uma única vez.
export const UserWithPasswordResponse = UserResponse.extend({ generatedPassword: z.string() })
export const UserListResponse = paginatedResponse(UserSchema)

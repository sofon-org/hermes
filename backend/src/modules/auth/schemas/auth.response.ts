// Respostas do módulo de auth. O token nunca aparece aqui, só no cookie httpOnly.
import { z } from 'zod'
import { userRoleEnum } from '../../../db/schema'

export const AuthUserSchema = z.object({
    id: z.string(),
    email: z.string(),
    name: z.string(),
    role: z.enum(userRoleEnum.enumValues),
    tenantId: z.string().nullable(),
    tenantTimezone: z.string().nullable(),
})

export const AuthUserResponse = z.object({ success: z.literal(true), message: z.string(), user: AuthUserSchema })

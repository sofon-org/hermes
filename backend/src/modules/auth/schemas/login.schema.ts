// Input de POST /auth/login. A senha tem teto de tamanho para ninguém forçar o servidor a hashear um texto gigante.
import { z } from 'zod'

export const LoginSchema = z.object({
    email: z.string().trim().toLowerCase().min(1).max(255),
    password: z.string().min(1).max(1024),
})

export type LoginInput = z.infer<typeof LoginSchema>

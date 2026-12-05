// Respostas do primeiro acesso.
import { z } from 'zod'

export const BootstrapStatusResponse = z.object({
    success: z.literal(true),
    message: z.string(),
    status: z.object({
        // true enquanto não existe nenhum usuário: só então o assistente de primeiro acesso funciona
        needed: z.boolean(),
        // true quando o servidor exige o token de primeiro acesso (BOOTSTRAP_TOKEN)
        tokenRequired: z.boolean(),
    }),
})

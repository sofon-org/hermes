// Entrada do export: a senha cifra o arquivo e não é guardada em lugar nenhum.
import { z } from 'zod'

export const MIN_BACKUP_PASSWORD = 12

export const exportBodySchema = z.object({
    password: z
        .string()
        .min(MIN_BACKUP_PASSWORD, `A senha precisa ter pelo menos ${MIN_BACKUP_PASSWORD} caracteres`)
        .max(256),
})
export type ExportBody = z.infer<typeof exportBodySchema>

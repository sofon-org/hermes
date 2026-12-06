// Entrada do export: a senha cifra o arquivo e não é guardada em lugar nenhum.
import { z } from 'zod'
import { sipDomainSchema } from '../../../lib/domain/sip'
import { idSchema } from '../../../schemas/responses'

export const MIN_BACKUP_PASSWORD = 12

export const exportBodySchema = z.object({
    password: z.string().min(MIN_BACKUP_PASSWORD, 'validation.password_min').max(256),
})
export type ExportBody = z.infer<typeof exportBodySchema>

// Só os campos enviados mudam.
export const updateSettingsSchema = z
    .strictObject({ sipBaseDomain: sipDomainSchema, defaultRoutePlanId: idSchema })
    .partial()
    .refine((input) => Object.keys(input).length > 0, 'validation.update_empty')
export type UpdateSettingsInput = z.infer<typeof updateSettingsSchema>

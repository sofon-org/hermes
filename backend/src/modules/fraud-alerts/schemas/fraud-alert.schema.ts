// Inputs dos alertas de fraude.
import { z } from 'zod'
import { idSchema, paginationQuery } from '../../../schemas/responses'

export const listFraudAlertsQuerySchema = z.object({
    ...paginationQuery,
    tenantId: idSchema.optional(),
    sipAccountId: idSchema.optional(),
})

export type ListFraudAlertsQuery = z.infer<typeof listFraudAlertsQuerySchema>

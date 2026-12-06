// Inputs dos alertas de fraude.
import { z } from 'zod'
import { fraudAlertKinds } from '../../../db/schema'
import { idSchema, paginationQuery } from '../../../schemas/responses'

export const listFraudAlertsQuerySchema = z.object({
    ...paginationQuery,
    tenantId: idSchema.optional(),
    sipAccountId: idSchema.optional(),
    kind: z.enum(fraudAlertKinds).optional(),
})

export type ListFraudAlertsQuery = z.infer<typeof listFraudAlertsQuerySchema>

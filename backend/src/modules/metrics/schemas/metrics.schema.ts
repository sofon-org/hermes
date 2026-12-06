// Inputs das métricas.
import { z } from 'zod'
import { dateTimeQuery, idSchema } from '../../../schemas/responses'
import { MAX_RANGE_DAYS } from '../../cdrs/schemas/cdr.schema'

export const channelsQuerySchema = z.object({ tenantId: idSchema.optional() })

export const summaryQuerySchema = z
    .object({ from: dateTimeQuery, to: dateTimeQuery, tenantId: idSchema.optional() })
    .refine((query) => query.from < query.to, 'validation.range_order')
    .refine((query) => query.to.getTime() - query.from.getTime() <= MAX_RANGE_DAYS * 86_400_000, {
        message: 'validation.range_max_days',
        params: { days: MAX_RANGE_DAYS },
    })

export type ChannelsQuery = z.infer<typeof channelsQuerySchema>
export type SummaryQuery = z.infer<typeof summaryQuerySchema>

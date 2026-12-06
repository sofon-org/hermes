// Inputs do consumo diário (teto de minutos, ADR-0026).
import { z } from 'zod'
import { idSchema } from '../../../schemas/responses'

export const tenantUsageParamsSchema = z.object({ tenantId: idSchema })

// sem sipAccountId libera o tenant inteiro (tenant e todas as contas); com ele, só a conta
export const releaseUsageSchema = z.strictObject({ sipAccountId: idSchema.optional() })

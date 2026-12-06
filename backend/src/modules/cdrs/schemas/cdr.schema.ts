// Filtros do CDR. Período obrigatório e de no máximo 31 dias: a tabela é particionada por mês e cresce rápido.
import { z } from 'zod'
import { cdrDirections } from '../../../db/external/cdrs'
import { booleanQuery, dateTimeQuery, idSchema, paginationQuery } from '../../../schemas/responses'

export const MAX_RANGE_DAYS = 31

export const cdrFiltersSchema = z
    .object({
        from: dateTimeQuery,
        to: dateTimeQuery,
        tenantId: idSchema.optional(),
        sipAccountId: idSchema.optional(),
        trunkId: idSchema.optional(),
        direction: z.enum(cdrDirections).optional(),
        answered: booleanQuery.optional(),
        sipCode: z.coerce.number().int().min(100).max(699).optional(),
        // parte do número de origem, destino ou DID
        number: z
            .string()
            .trim()
            .regex(/^\+?\d{1,20}$/)
            .optional(),
    })
    .refine((query) => query.from < query.to, 'validation.range_order')
    .refine((query) => query.to.getTime() - query.from.getTime() <= MAX_RANGE_DAYS * 86_400_000, {
        message: 'validation.range_max_days',
        params: { days: MAX_RANGE_DAYS },
    })

export const EXPORT_FORMATS = ['csv', 'xlsx', 'pdf'] as const
// PDF é para ler e imprimir: acima disso são centenas de páginas, então corta nas mais recentes e avisa no rodapé
export const PDF_MAX_ROWS = 5000

export const exportCdrsQuerySchema = z.intersection(
    cdrFiltersSchema,
    z.object({ format: z.enum(EXPORT_FORMATS).default('csv') }),
)

export const listCdrsQuerySchema = z.intersection(cdrFiltersSchema, z.object(paginationQuery))

export type CdrFilters = z.infer<typeof cdrFiltersSchema>
export type ExportCdrsQuery = z.infer<typeof exportCdrsQuerySchema>
export type ListCdrsQuery = z.infer<typeof listCdrsQuerySchema>

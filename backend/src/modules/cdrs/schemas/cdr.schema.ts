// Filtros do CDR. Período obrigatório e de no máximo 31 dias: a tabela é particionada por mês e cresce rápido.
import { z } from 'zod'
import { cdrDirections } from '../../../db/external/cdrs'
import { booleanQuery, dateTimeQuery, idSchema, paginationQuery } from '../../../schemas/responses'

export const MAX_RANGE_DAYS = 31
export const EXPORT_MAX_ROWS = 50_000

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
    .refine((query) => query.from < query.to, 'from precisa ser antes de to')
    .refine(
        (query) => query.to.getTime() - query.from.getTime() <= MAX_RANGE_DAYS * 86_400_000,
        `Período máximo de ${MAX_RANGE_DAYS} dias`,
    )

export const listCdrsQuerySchema = z.intersection(cdrFiltersSchema, z.object(paginationQuery))

export type CdrFilters = z.infer<typeof cdrFiltersSchema>
export type ListCdrsQuery = z.infer<typeof listCdrsQuerySchema>

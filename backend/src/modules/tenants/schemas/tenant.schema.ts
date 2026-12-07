// Inputs do módulo de tenants. Status não entra na criação (nasce `active`), só na edição.
// Default só na criação: no Zod 4 um campo com .default() dentro de .partial() volta preenchido, e o PATCH que não o
// menciona apagaria o valor (era o que zerava o contrato IXC).
import { z } from 'zod'
import { tenantStatusEnum } from '../../../db/schema'
import { internalNoteSchema } from '../../../lib/domain/internal-note'
import { blockedPrefixesSchema } from '../../../lib/domain/prefixes'
import { sipDomainSchema } from '../../../lib/domain/sip'
import { DEFAULT_TIMEZONE, timeZoneSchema } from '../../../lib/domain/timezone'
import { idSchema, paginationQuery } from '../../../schemas/responses'

export const DEFAULT_MAX_CPS = 10

const channels = z.number().int().min(0).max(10000)
// ADR-0026: CPS do tenant (0 = sem teto) e limite de chamadas por minuto (nulo = só alerta de fraude)
const cps = z.number().int().min(0).max(10000)
const callsPerMinute = z.number().int().min(1).max(100000).nullable()
// teto de minutos de saída por dia (nulo = sem teto)
const dailyMinutes = z.number().int().min(1).max(1000000).nullable()

const fields = {
    name: z.string().trim().min(1).max(255),
    sipDomain: sipDomainSchema,
    ixcContractId: z.number().int().positive().nullable(),
    maxInbound: channels,
    maxOutbound: channels,
    maxCps: cps,
    maxCallsPerMinute: callsPerMinute,
    maxDailyMinutes: dailyMinutes,
    routePlanId: idSchema,
    timezone: timeZoneSchema,
    allowInternational: z.boolean(),
    blockedPrefixes: blockedPrefixesSchema,
    internalNote: internalNoteSchema,
}

export const createTenantSchema = z.strictObject({
    ...fields,
    ixcContractId: fields.ixcContractId.default(null),
    maxCps: fields.maxCps.default(DEFAULT_MAX_CPS),
    maxCallsPerMinute: fields.maxCallsPerMinute.default(null),
    maxDailyMinutes: fields.maxDailyMinutes.default(null),
    timezone: fields.timezone.default(DEFAULT_TIMEZONE),
    allowInternational: fields.allowInternational.default(false),
    blockedPrefixes: fields.blockedPrefixes.default([]),
    internalNote: fields.internalNote.default(null),
})

export const updateTenantSchema = z
    .strictObject({ ...fields, status: z.enum(tenantStatusEnum.enumValues) })
    .partial()
    .refine((input) => Object.keys(input).length > 0, 'validation.update_empty')

export const tenantIdParamsSchema = z.object({ id: idSchema })

export const listTenantsQuerySchema = z.object({
    ...paginationQuery,
    search: z.string().trim().max(100).optional(),
    status: z.enum(tenantStatusEnum.enumValues).optional(),
})

export type CreateTenantInput = z.infer<typeof createTenantSchema>
export type UpdateTenantInput = z.infer<typeof updateTenantSchema>
export type ListTenantsQuery = z.infer<typeof listTenantsQuerySchema>

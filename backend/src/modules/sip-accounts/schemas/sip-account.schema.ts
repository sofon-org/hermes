// Inputs das contas SIP. Senha nunca vem no corpo: digest gera senha na criação e no reset (devolvida uma vez).
// Autenticação por IP exige ao menos um endereço; `addresses` substitui a lista inteira.
import { z } from 'zod'
import { sipAccountAuthTypeEnum, sipAccountStatusEnum } from '../../../db/schema'
import { internalNoteSchema } from '../../../lib/domain/internal-note'
import { ipSchema, sipUsernameSchema } from '../../../lib/domain/sip'
import { idSchema, paginationQuery } from '../../../schemas/responses'

const channels = z.number().int().min(0).max(10000).nullable()
const addresses = z
    .array(ipSchema)
    .max(20)
    .refine((list) => new Set(list).size === list.length, 'IP repetido')

const fields = {
    username: sipUsernameSchema,
    authType: z.enum(sipAccountAuthTypeEnum.enumValues),
    areaCode: z.string().regex(/^[1-9]\d$/, 'DDD inválido'),
    maxInbound: channels,
    maxOutbound: channels,
    callerIdDidId: idSchema.nullable(),
    allowExternalCallerId: z.boolean(),
    routePlanId: idSchema.nullable(),
    addresses,
    // só super_admin pode enviar (o service confere)
    internalNote: internalNoteSchema,
}

const ipNeedsAddress = (input: { authType?: string; addresses?: string[] }) =>
    input.authType !== 'ip' || (input.addresses?.length ?? 0) > 0

export const createSipAccountSchema = z
    .strictObject({
        ...fields,
        authType: fields.authType.default('digest'),
        maxInbound: channels.default(null),
        maxOutbound: channels.default(null),
        callerIdDidId: fields.callerIdDidId.default(null),
        allowExternalCallerId: fields.allowExternalCallerId.default(false),
        routePlanId: fields.routePlanId.default(null),
        addresses: addresses.default([]),
        internalNote: fields.internalNote.optional(),
    })
    .refine(ipNeedsAddress, 'Autenticação por IP exige ao menos um endereço')

export const updateSipAccountSchema = z
    .strictObject({ ...fields, status: z.enum(sipAccountStatusEnum.enumValues) })
    .omit({ username: true })
    .partial()
    .refine((input) => Object.keys(input).length > 0, 'Informe ao menos um campo para atualizar')

export const sipAccountParamsSchema = z.object({ tenantId: idSchema, id: idSchema })

export const listSipAccountsQuerySchema = z.object({
    ...paginationQuery,
    search: z.string().trim().max(100).optional(),
    status: z.enum(sipAccountStatusEnum.enumValues).optional(),
})

export type CreateSipAccountInput = z.infer<typeof createSipAccountSchema>
export type UpdateSipAccountInput = z.infer<typeof updateSipAccountSchema>
export type ListSipAccountsQuery = z.infer<typeof listSipAccountsQuerySchema>

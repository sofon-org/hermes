// Inputs dos DIDs. Em estoque (sem tenant) o DID não tem destino. Atribuído: conta SIP do mesmo tenant, ou IP (e porta)
// do PABX do tenant.
import { z } from 'zod'
import { didDestinationTypeEnum } from '../../../db/schema'
import { internalNoteSchema } from '../../../lib/domain/internal-note'
import { e164Schema, ipSchema } from '../../../lib/domain/sip'
import { booleanQuery, idSchema, paginationQuery } from '../../../schemas/responses'

// Default só na criação: no Zod 4 um campo com .default() dentro de .partial() volta preenchido e o PATCH apagaria o valor.
const destination = {
    destinationType: z.enum(didDestinationTypeEnum.enumValues),
    destinationSipAccountId: idSchema.nullable(),
    destinationAddress: ipSchema.nullable(),
    destinationPort: z.number().int().min(1).max(65535).nullable(),
}

type Destination = {
    destinationType?: string | null
    destinationSipAccountId?: string | null
    destinationAddress?: string | null
    destinationPort?: number | null
}

const hasTarget = (input: Destination) =>
    Boolean(input.destinationSipAccountId || input.destinationAddress || input.destinationPort)

const destinationIsConsistent = (input: Destination) =>
    !input.destinationType ||
    (input.destinationType === 'sip_account'
        ? Boolean(input.destinationSipAccountId)
        : Boolean(input.destinationAddress))

const DESTINATION_MESSAGE = 'Destino sip_account exige destinationSipAccountId; destino ip exige destinationAddress'
const STOCK_MESSAGE = 'DID em estoque (sem tenant) não tem destino'
const ASSIGNED_MESSAGE = 'DID de um tenant exige o destino (destinationType)'

export const createDidSchema = z
    .strictObject({
        number: e164Schema,
        tenantId: idSchema.nullable().default(null),
        destinationType: destination.destinationType.nullable().default(null),
        destinationSipAccountId: destination.destinationSipAccountId.default(null),
        destinationAddress: destination.destinationAddress.default(null),
        destinationPort: destination.destinationPort.default(null),
        internalNote: internalNoteSchema.default(null),
    })
    .refine((input) => input.tenantId !== null || (!input.destinationType && !hasTarget(input)), STOCK_MESSAGE)
    .refine((input) => input.tenantId === null || Boolean(input.destinationType), ASSIGNED_MESSAGE)
    .refine(destinationIsConsistent, DESTINATION_MESSAGE)

// Três usos do PATCH: trocar o destino (bloco inteiro: tipo + alvo), atribuir um DID em estoque (tenantId + destino) e
// devolver ao estoque (tenantId nulo, o destino é apagado). Mover direto entre tenants não existe: devolva ao estoque antes.
export const updateDidSchema = z
    .strictObject({ tenantId: idSchema.nullable(), ...destination, internalNote: internalNoteSchema })
    .partial()
    .refine(destinationIsConsistent, DESTINATION_MESSAGE)
    // trocar o alvo (conta ou IP) sem dizer o tipo deixaria o DID num estado que o banco recusa
    .refine(
        (input) =>
            input.destinationType !== undefined ||
            (input.destinationSipAccountId === undefined && input.destinationAddress === undefined),
        'Para trocar o destino, informe destinationType junto',
    )
    .refine((input) => !input.tenantId || input.destinationType !== undefined, ASSIGNED_MESSAGE)
    .refine(
        (input) => input.tenantId !== null || (input.destinationType === undefined && !hasTarget(input)),
        STOCK_MESSAGE,
    )
    .refine((input) => Object.keys(input).length > 0, 'Informe ao menos um campo para atualizar')

export const didIdParamsSchema = z.object({ id: idSchema })

export const listDidsQuerySchema = z.object({
    ...paginationQuery,
    search: z.string().trim().max(20).optional(),
    tenantId: idSchema.optional(),
    // true = só os em estoque, false = só os atribuídos
    stock: booleanQuery.optional(),
})

export type CreateDidInput = z.infer<typeof createDidSchema>
export type UpdateDidInput = z.infer<typeof updateDidSchema>
export type ListDidsQuery = z.infer<typeof listDidsQuerySchema>

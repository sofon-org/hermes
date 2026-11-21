// Inputs dos DIDs. Destino: conta SIP do mesmo tenant, ou IP (e porta) do PABX do tenant.
import { z } from 'zod'
import { didDestinationTypeEnum } from '../../../db/schema'
import { e164Schema, ipSchema } from '../../../lib/domain/sip'
import { idSchema, paginationQuery } from '../../../schemas/responses'

// Default só na criação: no Zod 4 um campo com .default() dentro de .partial() volta preenchido e o PATCH apagaria o valor.
const destination = {
    destinationType: z.enum(didDestinationTypeEnum.enumValues),
    destinationSipAccountId: idSchema.nullable(),
    destinationAddress: ipSchema.nullable(),
    destinationPort: z.number().int().min(1).max(65535).nullable(),
}

type Destination = {
    destinationType?: string
    destinationSipAccountId?: string | null
    destinationAddress?: string | null
}

const destinationIsConsistent = (input: Destination) =>
    input.destinationType === undefined ||
    (input.destinationType === 'sip_account'
        ? Boolean(input.destinationSipAccountId)
        : Boolean(input.destinationAddress))

const DESTINATION_MESSAGE = 'Destino sip_account exige destinationSipAccountId; destino ip exige destinationAddress'

export const createDidSchema = z
    .strictObject({
        number: e164Schema,
        tenantId: idSchema,
        destinationType: destination.destinationType,
        destinationSipAccountId: destination.destinationSipAccountId.default(null),
        destinationAddress: destination.destinationAddress.default(null),
        destinationPort: destination.destinationPort.default(null),
    })
    .refine(destinationIsConsistent, DESTINATION_MESSAGE)

// Trocar o destino manda o bloco inteiro (tipo + alvo). Número e tenant não mudam: remova e cadastre de novo.
export const updateDidSchema = z
    .strictObject(destination)
    .partial()
    .refine(destinationIsConsistent, DESTINATION_MESSAGE)
    // trocar o alvo (conta ou IP) sem dizer o tipo deixaria o DID num estado que o banco recusa
    .refine(
        (input) =>
            input.destinationType !== undefined ||
            (input.destinationSipAccountId === undefined && input.destinationAddress === undefined),
        'Para trocar o destino, informe destinationType junto',
    )
    .refine((input) => Object.keys(input).length > 0, 'Informe ao menos um campo para atualizar')

export const didIdParamsSchema = z.object({ id: idSchema })

export const listDidsQuerySchema = z.object({
    ...paginationQuery,
    search: z.string().trim().max(20).optional(),
    tenantId: idSchema.optional(),
})

export type CreateDidInput = z.infer<typeof createDidSchema>
export type UpdateDidInput = z.infer<typeof updateDidSchema>
export type ListDidsQuery = z.infer<typeof listDidsQuerySchema>

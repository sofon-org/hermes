// Inputs do módulo de troncos. REGISTER exige usuário, realm e senha; a senha vira HA1 e é descartada.
import { z } from 'zod'
import { numberFormatEnum, sipTransportEnum, trunkAuthTypeEnum, trunkStatusEnum } from '../../../db/schema'
import { ipSchema } from '../../../lib/domain/sip'
import { idSchema, paginationQuery } from '../../../schemas/responses'

const fields = {
    name: z.string().trim().min(1).max(100),
    authType: z.enum(trunkAuthTypeEnum.enumValues),
    host: z
        .string()
        .trim()
        .toLowerCase()
        .regex(/^[a-z0-9.:-]{1,255}$/, 'Host inválido (IP ou hostname)'),
    port: z.number().int().min(1).max(65535).default(5060),
    transport: z.enum(sipTransportEnum.enumValues).default('udp'),
    inboundAddress: ipSchema.nullable().default(null),
    numberFormat: z.enum(numberFormatEnum.enumValues).default('e164'),
    techPrefix: z
        .string()
        .trim()
        .regex(/^\d{0,16}$/, 'Prefixo técnico deve ter só dígitos')
        .default(''),
    username: z.string().trim().min(1).max(128).nullable().default(null),
    authRealm: z.string().trim().min(1).max(255).nullable().default(null),
    password: z.string().min(1).max(255).nullable().default(null),
}

const registerNeedsCredentials = (input: {
    authType?: string
    username?: unknown
    authRealm?: unknown
    password?: unknown
}) => input.authType !== 'register' || Boolean(input.username && input.authRealm && input.password)

export const createTrunkSchema = z
    .strictObject(fields)
    .refine(registerNeedsCredentials, 'Tronco por REGISTER exige usuário, realm e senha')

// Na edição, trocar para REGISTER ou mudar usuário/realm exige a senha de novo (o HA1 depende dos três).
export const updateTrunkSchema = z
    .strictObject({
        name: fields.name,
        authType: fields.authType,
        host: fields.host,
        port: z.number().int().min(1).max(65535),
        transport: z.enum(sipTransportEnum.enumValues),
        inboundAddress: ipSchema.nullable(),
        numberFormat: z.enum(numberFormatEnum.enumValues),
        techPrefix: z
            .string()
            .trim()
            .regex(/^\d{0,16}$/),
        username: z.string().trim().min(1).max(128).nullable(),
        authRealm: z.string().trim().min(1).max(255).nullable(),
        password: z.string().min(1).max(255),
        status: z.enum(trunkStatusEnum.enumValues),
    })
    .partial()
    .refine((input) => Object.keys(input).length > 0, 'Informe ao menos um campo para atualizar')

export const trunkIdParamsSchema = z.object({ id: idSchema })

export const listTrunksQuerySchema = z.object({
    ...paginationQuery,
    search: z.string().trim().max(100).optional(),
    status: z.enum(trunkStatusEnum.enumValues).optional(),
})

export type CreateTrunkInput = z.infer<typeof createTrunkSchema>
export type UpdateTrunkInput = z.infer<typeof updateTrunkSchema>
export type ListTrunksQuery = z.infer<typeof listTrunksQuerySchema>

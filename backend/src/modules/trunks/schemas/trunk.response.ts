// Respostas do módulo de troncos. O HA1 nunca sai, só se há credencial.
import { z } from 'zod'
import { numberFormatEnum, sipTransportEnum, trunkAuthTypeEnum, trunkStatusEnum } from '../../../db/schema'
import { paginatedResponse } from '../../../schemas/responses'

export const TrunkSchema = z.object({
    id: z.string(),
    name: z.string(),
    authType: z.enum(trunkAuthTypeEnum.enumValues),
    host: z.string(),
    port: z.number(),
    transport: z.enum(sipTransportEnum.enumValues),
    inboundAddress: z.string().nullable(),
    numberFormat: z.enum(numberFormatEnum.enumValues),
    techPrefix: z.string(),
    username: z.string().nullable(),
    authRealm: z.string().nullable(),
    hasCredentials: z.boolean(),
    status: z.enum(trunkStatusEnum.enumValues),
    createdAt: z.string(),
    updatedAt: z.string(),
})

export const TrunkResponse = z.object({ success: z.literal(true), message: z.string(), trunk: TrunkSchema })
export const TrunkListResponse = paginatedResponse(TrunkSchema)

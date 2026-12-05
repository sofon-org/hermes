// Respostas dos DIDs.
import { z } from 'zod'
import { didDestinationTypeEnum } from '../../../db/schema'
import { paginatedResponse } from '../../../schemas/responses'

export const DidSchema = z.object({
    id: z.string(),
    number: z.string(),
    // nulos quando o DID está em estoque
    tenantId: z.string().nullable(),
    destinationType: z.enum(didDestinationTypeEnum.enumValues).nullable(),
    destinationSipAccountId: z.string().nullable(),
    destinationAddress: z.string().nullable(),
    destinationPort: z.number().nullable(),
    // só super_admin vê; para o tenant é sempre null
    internalNote: z.string().nullable(),
    createdAt: z.string(),
    updatedAt: z.string(),
})

export const DidResponse = z.object({ success: z.literal(true), message: z.string(), did: DidSchema })
export const DidListResponse = paginatedResponse(DidSchema)

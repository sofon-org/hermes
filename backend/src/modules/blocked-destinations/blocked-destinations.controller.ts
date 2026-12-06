// Controllers dos destinos bloqueados.
import { withErrorHandling } from '../../lib/errors'
import * as BlockedDestinationsService from './blocked-destinations.service'
import { blockedDestinationIdParamsSchema, createBlockedDestinationSchema } from './schemas/blocked-destination.schema'

export const list = withErrorHandling(async (_req, reply) => {
    const blockedDestinations = await BlockedDestinationsService.listBlockedDestinations()
    return reply.send({ success: true, message: 'Blocked destinations listed', blockedDestinations })
})

export const create = withErrorHandling(async (req, reply) => {
    const blockedDestination = await BlockedDestinationsService.createBlockedDestination(
        createBlockedDestinationSchema.parse(req.body),
    )
    return reply.code(201).send({ success: true, message: 'Destination blocked', blockedDestination })
})

export const remove = withErrorHandling(async (req, reply) => {
    const { id } = blockedDestinationIdParamsSchema.parse(req.params)
    await BlockedDestinationsService.deleteBlockedDestination(id)
    return reply.send({ success: true, message: 'Destination unblocked' })
})

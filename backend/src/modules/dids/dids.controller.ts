// Controllers dos DIDs.
import { withErrorHandling } from '../../lib/errors'
import { requireActor } from '../auth/auth.middleware'
import * as DidsService from './dids.service'
import { createDidSchema, didIdParamsSchema, listDidsQuerySchema, updateDidSchema } from './schemas/did.schema'

export const list = withErrorHandling(async (req, reply) => {
    const result = await DidsService.listDids(requireActor(req), listDidsQuerySchema.parse(req.query))
    return reply.send({ success: true, message: 'DIDs listed', ...result })
})

export const get = withErrorHandling(async (req, reply) => {
    const { id } = didIdParamsSchema.parse(req.params)
    return reply.send({
        success: true,
        message: 'DID found',
        did: await DidsService.getDid(requireActor(req), id),
    })
})

export const create = withErrorHandling(async (req, reply) => {
    const did = await DidsService.createDid(createDidSchema.parse(req.body))
    return reply.code(201).send({ success: true, message: 'DID registered', did })
})

export const update = withErrorHandling(async (req, reply) => {
    const { id } = didIdParamsSchema.parse(req.params)
    const did = await DidsService.updateDid(requireActor(req), id, updateDidSchema.parse(req.body))
    return reply.send({ success: true, message: 'DID updated', did })
})

export const remove = withErrorHandling(async (req, reply) => {
    const { id } = didIdParamsSchema.parse(req.params)
    await DidsService.deleteDid(requireActor(req), id)
    return reply.send({ success: true, message: 'DID removed' })
})

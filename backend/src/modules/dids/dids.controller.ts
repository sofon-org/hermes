// Controllers dos DIDs.
import { withErrorHandling } from '../../lib/errors'
import { requireActor } from '../auth/auth.middleware'
import * as DidsService from './dids.service'
import { createDidSchema, didIdParamsSchema, listDidsQuerySchema, updateDidSchema } from './schemas/did.schema'

export const list = withErrorHandling(async (req, reply) => {
    const result = await DidsService.listDids(requireActor(req), listDidsQuerySchema.parse(req.query))
    return reply.send({ success: true, message: 'DIDs listados', ...result })
})

export const get = withErrorHandling(async (req, reply) => {
    const { id } = didIdParamsSchema.parse(req.params)
    return reply.send({
        success: true,
        message: 'DID encontrado',
        did: await DidsService.getDid(requireActor(req), id),
    })
})

export const create = withErrorHandling(async (req, reply) => {
    const did = await DidsService.createDid(createDidSchema.parse(req.body))
    return reply.code(201).send({ success: true, message: 'DID cadastrado', did })
})

export const update = withErrorHandling(async (req, reply) => {
    const { id } = didIdParamsSchema.parse(req.params)
    const did = await DidsService.updateDid(requireActor(req), id, updateDidSchema.parse(req.body))
    return reply.send({ success: true, message: 'DID atualizado', did })
})

export const remove = withErrorHandling(async (req, reply) => {
    const { id } = didIdParamsSchema.parse(req.params)
    await DidsService.deleteDid(requireActor(req), id)
    return reply.send({ success: true, message: 'DID removido' })
})

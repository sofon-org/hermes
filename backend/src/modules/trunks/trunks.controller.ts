// Controllers de troncos.
import { withErrorHandling } from '../../lib/errors'
import {
    createTrunkSchema,
    listTrunksQuerySchema,
    trunkIdParamsSchema,
    updateTrunkSchema,
} from './schemas/trunk.schema'
import * as TrunksService from './trunks.service'

export const list = withErrorHandling(async (req, reply) => {
    const result = await TrunksService.listTrunks(listTrunksQuerySchema.parse(req.query))
    return reply.send({ success: true, message: 'Trunks listed', ...result })
})

export const get = withErrorHandling(async (req, reply) => {
    const { id } = trunkIdParamsSchema.parse(req.params)
    return reply.send({ success: true, message: 'Trunk found', trunk: await TrunksService.getTrunk(id) })
})

export const create = withErrorHandling(async (req, reply) => {
    const trunk = await TrunksService.createTrunk(createTrunkSchema.parse(req.body))
    return reply.code(201).send({ success: true, message: 'Trunk created', trunk })
})

export const update = withErrorHandling(async (req, reply) => {
    const { id } = trunkIdParamsSchema.parse(req.params)
    const trunk = await TrunksService.updateTrunk(id, updateTrunkSchema.parse(req.body))
    return reply.send({ success: true, message: 'Trunk updated', trunk })
})

export const remove = withErrorHandling(async (req, reply) => {
    const { id } = trunkIdParamsSchema.parse(req.params)
    await TrunksService.deleteTrunk(id)
    return reply.send({ success: true, message: 'Trunk deleted' })
})

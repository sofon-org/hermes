// Controllers de grupos de tronco.
import { withErrorHandling } from '../../lib/errors'
import {
    createTrunkGroupSchema,
    listTrunkGroupsQuerySchema,
    trunkGroupIdParamsSchema,
    updateTrunkGroupSchema,
} from './schemas/trunk-group.schema'
import * as TrunkGroupsService from './trunk-groups.service'

export const list = withErrorHandling(async (req, reply) => {
    const result = await TrunkGroupsService.listTrunkGroups(listTrunkGroupsQuerySchema.parse(req.query))
    return reply.send({ success: true, message: 'Trunk groups listed', ...result })
})

export const get = withErrorHandling(async (req, reply) => {
    const { id } = trunkGroupIdParamsSchema.parse(req.params)
    const trunkGroup = await TrunkGroupsService.getTrunkGroup(id)
    return reply.send({ success: true, message: 'Trunk group found', trunkGroup })
})

export const create = withErrorHandling(async (req, reply) => {
    const trunkGroup = await TrunkGroupsService.createTrunkGroup(createTrunkGroupSchema.parse(req.body))
    return reply.code(201).send({ success: true, message: 'Trunk group created', trunkGroup })
})

export const update = withErrorHandling(async (req, reply) => {
    const { id } = trunkGroupIdParamsSchema.parse(req.params)
    const trunkGroup = await TrunkGroupsService.updateTrunkGroup(id, updateTrunkGroupSchema.parse(req.body))
    return reply.send({ success: true, message: 'Trunk group updated', trunkGroup })
})

export const remove = withErrorHandling(async (req, reply) => {
    const { id } = trunkGroupIdParamsSchema.parse(req.params)
    await TrunkGroupsService.deleteTrunkGroup(id)
    return reply.send({ success: true, message: 'Trunk group deleted' })
})

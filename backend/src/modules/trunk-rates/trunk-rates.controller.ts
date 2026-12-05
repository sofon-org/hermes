// Controllers de tarifas do tronco.
import { withErrorHandling } from '../../lib/errors'
import {
    createTrunkRateSchema,
    importTrunkRatesSchema,
    listTrunkRatesQuerySchema,
    trunkRateIdParamsSchema,
    trunkRateParamsSchema,
    updateTrunkRateSchema,
} from './schemas/trunk-rate.schema'
import * as TrunkRatesService from './trunk-rates.service'

export const list = withErrorHandling(async (req, reply) => {
    const { trunkId } = trunkRateParamsSchema.parse(req.params)
    const result = await TrunkRatesService.listTrunkRates(trunkId, listTrunkRatesQuerySchema.parse(req.query))
    return reply.send({ success: true, message: 'Tarifas listadas', ...result })
})

export const create = withErrorHandling(async (req, reply) => {
    const { trunkId } = trunkRateParamsSchema.parse(req.params)
    const rate = await TrunkRatesService.createTrunkRate(trunkId, createTrunkRateSchema.parse(req.body))
    return reply.code(201).send({ success: true, message: 'Tarifa criada', rate })
})

export const update = withErrorHandling(async (req, reply) => {
    const { trunkId, id } = trunkRateIdParamsSchema.parse(req.params)
    const rate = await TrunkRatesService.updateTrunkRate(trunkId, id, updateTrunkRateSchema.parse(req.body))
    return reply.send({ success: true, message: 'Tarifa atualizada', rate })
})

export const remove = withErrorHandling(async (req, reply) => {
    const { trunkId, id } = trunkRateIdParamsSchema.parse(req.params)
    await TrunkRatesService.deleteTrunkRate(trunkId, id)
    return reply.send({ success: true, message: 'Tarifa apagada' })
})

export const importRates = withErrorHandling(async (req, reply) => {
    const { trunkId } = trunkRateParamsSchema.parse(req.params)
    const result = await TrunkRatesService.importTrunkRates(trunkId, importTrunkRatesSchema.parse(req.body))
    return reply.send({ success: true, message: 'Tarifas importadas', ...result })
})

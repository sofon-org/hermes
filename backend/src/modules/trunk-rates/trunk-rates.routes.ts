// Rotas de tarifas do tronco (/trunks/:trunkId/rates). Infra global: só super_admin.
import type { FastifyInstance } from 'fastify'
import { messageResponse, responses, cookieSecurity as security } from '../../schemas/responses'
import { superAdminOnly } from '../auth/auth.middleware'
import { ImportTrunkRatesResponse, TrunkRateListResponse, TrunkRateResponse } from './schemas/trunk-rate.response'
import {
    createTrunkRateSchema,
    importTrunkRatesSchema,
    listTrunkRatesQuerySchema,
    trunkRateIdParamsSchema,
    trunkRateParamsSchema,
    updateTrunkRateSchema,
} from './schemas/trunk-rate.schema'
import * as TrunkRatesController from './trunk-rates.controller'

const tags = ['Trunk rates']

export async function trunkRatesRoutes(router: FastifyInstance) {
    for (const hook of superAdminOnly) router.addHook('onRequest', hook)

    router.get(
        '/',
        {
            schema: {
                tags,
                summary: 'Lista as tarifas do tronco (busca por prefixo)',
                security,
                params: trunkRateParamsSchema,
                querystring: listTrunkRatesQuerySchema,
                response: responses({ 200: TrunkRateListResponse }, [400, 401, 403, 404]),
            },
        },
        TrunkRatesController.list,
    )
    router.post(
        '/',
        {
            schema: {
                tags,
                summary: 'Cria tarifa (custo por minuto de um prefixo)',
                security,
                params: trunkRateParamsSchema,
                body: createTrunkRateSchema,
                response: responses({ 201: TrunkRateResponse }, [400, 401, 403, 404, 409]),
            },
        },
        TrunkRatesController.create,
    )
    router.post(
        '/import',
        {
            // até 10 mil linhas por arquivo: cabe no limite de corpo e numa transação
            schema: {
                tags,
                summary: 'Importa tarifas (merge cria e atualiza, replace troca a tabela do tronco)',
                security,
                params: trunkRateParamsSchema,
                body: importTrunkRatesSchema,
                response: responses({ 200: ImportTrunkRatesResponse }, [400, 401, 403, 404]),
            },
        },
        TrunkRatesController.importRates,
    )
    router.patch(
        '/:id',
        {
            schema: {
                tags,
                summary: 'Atualiza tarifa',
                security,
                params: trunkRateIdParamsSchema,
                body: updateTrunkRateSchema,
                response: responses({ 200: TrunkRateResponse }, [400, 401, 403, 404, 409]),
            },
        },
        TrunkRatesController.update,
    )
    router.delete(
        '/:id',
        {
            schema: {
                tags,
                summary: 'Apaga tarifa',
                security,
                params: trunkRateIdParamsSchema,
                response: responses({ 200: messageResponse }, [400, 401, 403, 404]),
            },
        },
        TrunkRatesController.remove,
    )
}

// Controllers das contas SIP (aninhadas em /tenants/:tenantId).
import { withErrorHandling } from '../../lib/errors'
import { tenantScopeParams } from '../../schemas/responses'
import { requireActor } from '../auth/auth.middleware'
import {
    createSipAccountSchema,
    listSipAccountsQuerySchema,
    sipAccountParamsSchema,
    updateSipAccountSchema,
} from './schemas/sip-account.schema'
import * as SipAccountsService from './sip-accounts.service'

export const list = withErrorHandling(async (req, reply) => {
    const { tenantId } = tenantScopeParams.parse(req.params)
    const result = await SipAccountsService.listSipAccounts(
        requireActor(req),
        tenantId,
        listSipAccountsQuerySchema.parse(req.query),
    )
    return reply.send({ success: true, message: 'Contas SIP listadas', ...result })
})

export const get = withErrorHandling(async (req, reply) => {
    const { tenantId, id } = sipAccountParamsSchema.parse(req.params)
    const sipAccount = await SipAccountsService.getSipAccount(requireActor(req), tenantId, id)
    return reply.send({ success: true, message: 'Conta SIP encontrada', sipAccount })
})

export const create = withErrorHandling(async (req, reply) => {
    const { tenantId } = tenantScopeParams.parse(req.params)
    const result = await SipAccountsService.createSipAccount(
        requireActor(req),
        tenantId,
        createSipAccountSchema.parse(req.body),
    )
    return reply
        .code(201)
        .header('cache-control', 'no-store')
        .send({ success: true, message: 'Conta SIP criada', ...result })
})

export const update = withErrorHandling(async (req, reply) => {
    const { tenantId, id } = sipAccountParamsSchema.parse(req.params)
    const sipAccount = await SipAccountsService.updateSipAccount(
        requireActor(req),
        tenantId,
        id,
        updateSipAccountSchema.parse(req.body),
    )
    return reply.send({ success: true, message: 'Conta SIP atualizada', sipAccount })
})

export const resetPassword = withErrorHandling(async (req, reply) => {
    const { tenantId, id } = sipAccountParamsSchema.parse(req.params)
    const result = await SipAccountsService.resetSipPassword(requireActor(req), tenantId, id)
    return reply.header('cache-control', 'no-store').send({ success: true, message: 'Senha SIP redefinida', ...result })
})

export const remove = withErrorHandling(async (req, reply) => {
    const { tenantId, id } = sipAccountParamsSchema.parse(req.params)
    await SipAccountsService.deleteSipAccount(requireActor(req), tenantId, id)
    return reply.send({ success: true, message: 'Conta SIP apagada' })
})

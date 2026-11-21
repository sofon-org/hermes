// Controllers de usuários: parse, service e resposta. Senha gerada vai no corpo uma vez, sem cache.
import { withErrorHandling } from '../../lib/errors'
import { requireActor } from '../auth/auth.middleware'
import { createUserSchema, listUsersQuerySchema, updateUserSchema, userIdParamsSchema } from './schemas/user.schema'
import * as UsersService from './users.service'

export const list = withErrorHandling(async (req, reply) => {
    const result = await UsersService.listUsers(requireActor(req), listUsersQuerySchema.parse(req.query))
    return reply.send({ success: true, message: 'Usuários listados', ...result })
})

export const get = withErrorHandling(async (req, reply) => {
    const { id } = userIdParamsSchema.parse(req.params)
    const user = await UsersService.getUser(requireActor(req), id)
    return reply.send({ success: true, message: 'Usuário encontrado', user })
})

export const create = withErrorHandling(async (req, reply) => {
    const result = await UsersService.createUser(requireActor(req), createUserSchema.parse(req.body))
    return reply
        .code(201)
        .header('cache-control', 'no-store')
        .send({ success: true, message: 'Usuário criado', ...result })
})

export const update = withErrorHandling(async (req, reply) => {
    const { id } = userIdParamsSchema.parse(req.params)
    const user = await UsersService.updateUser(requireActor(req), id, updateUserSchema.parse(req.body))
    return reply.send({ success: true, message: 'Usuário atualizado', user })
})

export const resetPassword = withErrorHandling(async (req, reply) => {
    const { id } = userIdParamsSchema.parse(req.params)
    const result = await UsersService.resetPassword(requireActor(req), id)
    return reply.header('cache-control', 'no-store').send({ success: true, message: 'Senha redefinida', ...result })
})

export const remove = withErrorHandling(async (req, reply) => {
    const { id } = userIdParamsSchema.parse(req.params)
    await UsersService.deleteUser(requireActor(req), id)
    return reply.send({ success: true, message: 'Usuário apagado' })
})

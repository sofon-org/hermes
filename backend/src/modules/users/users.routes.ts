// Rotas de usuários (/users). Qualquer autenticado lê o que enxerga; super_admin e admin do tenant escrevem.
import type { FastifyInstance } from 'fastify'
import { messageResponse, responses, cookieSecurity as security } from '../../schemas/responses'
import { authenticate, tenantAdminOnly } from '../auth/auth.middleware'
import { UserListResponse, UserResponse, UserWithPasswordResponse } from './schemas/user.response'
import { createUserSchema, listUsersQuerySchema, updateUserSchema, userIdParamsSchema } from './schemas/user.schema'
import * as UsersController from './users.controller'

const tags = ['Users']

export async function usersRoutes(router: FastifyInstance) {
    router.get(
        '/',
        {
            onRequest: [authenticate],
            schema: {
                tags,
                summary: 'Lista usuários (super_admin vê todos, os demais só o próprio tenant)',
                security,
                querystring: listUsersQuerySchema,
                response: responses({ 200: UserListResponse }, [400, 401]),
            },
        },
        UsersController.list,
    )
    router.get(
        '/:id',
        {
            onRequest: [authenticate],
            schema: {
                tags,
                summary: 'Busca um usuário',
                security,
                params: userIdParamsSchema,
                response: responses({ 200: UserResponse }, [400, 401, 404]),
            },
        },
        UsersController.get,
    )
    router.post(
        '/',
        {
            onRequest: tenantAdminOnly,
            schema: {
                tags,
                summary: 'Cria usuário com senha gerada (devolvida uma única vez)',
                security,
                body: createUserSchema,
                response: responses({ 201: UserWithPasswordResponse }, [400, 401, 403, 404, 409]),
            },
        },
        UsersController.create,
    )
    router.patch(
        '/:id',
        {
            onRequest: tenantAdminOnly,
            schema: {
                tags,
                summary: 'Atualiza nome, status ou papel',
                security,
                params: userIdParamsSchema,
                body: updateUserSchema,
                response: responses({ 200: UserResponse }, [400, 401, 403, 404]),
            },
        },
        UsersController.update,
    )
    router.post(
        '/:id/reset-password',
        {
            onRequest: tenantAdminOnly,
            schema: {
                tags,
                summary: 'Gera senha nova (devolvida uma vez) e derruba as sessões da conta',
                security,
                params: userIdParamsSchema,
                response: responses({ 200: UserWithPasswordResponse }, [400, 401, 403, 404]),
            },
        },
        UsersController.resetPassword,
    )
    router.delete(
        '/:id',
        {
            onRequest: tenantAdminOnly,
            schema: {
                tags,
                summary: 'Apaga usuário e derruba as sessões',
                security,
                params: userIdParamsSchema,
                response: responses({ 200: messageResponse }, [400, 401, 403, 404]),
            },
        },
        UsersController.remove,
    )
}

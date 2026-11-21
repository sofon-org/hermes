// Controllers de tenants.
import { withErrorHandling } from '../../lib/errors'
import { requireActor } from '../auth/auth.middleware'
import {
    createTenantSchema,
    listTenantsQuerySchema,
    tenantIdParamsSchema,
    updateTenantSchema,
} from './schemas/tenant.schema'
import * as TenantsService from './tenants.service'

export const list = withErrorHandling(async (req, reply) => {
    const result = await TenantsService.listTenants(listTenantsQuerySchema.parse(req.query))
    return reply.send({ success: true, message: 'Tenants listados', ...result })
})

export const get = withErrorHandling(async (req, reply) => {
    const { id } = tenantIdParamsSchema.parse(req.params)
    const tenant = await TenantsService.getTenant(requireActor(req), id)
    return reply.send({ success: true, message: 'Tenant encontrado', tenant })
})

export const create = withErrorHandling(async (req, reply) => {
    const tenant = await TenantsService.createTenant(createTenantSchema.parse(req.body))
    return reply.code(201).send({ success: true, message: 'Tenant criado', tenant })
})

export const update = withErrorHandling(async (req, reply) => {
    const { id } = tenantIdParamsSchema.parse(req.params)
    const tenant = await TenantsService.updateTenant(id, updateTenantSchema.parse(req.body))
    return reply.send({ success: true, message: 'Tenant atualizado', tenant })
})

export const remove = withErrorHandling(async (req, reply) => {
    const { id } = tenantIdParamsSchema.parse(req.params)
    await TenantsService.deleteTenant(id)
    return reply.send({ success: true, message: 'Tenant apagado' })
})

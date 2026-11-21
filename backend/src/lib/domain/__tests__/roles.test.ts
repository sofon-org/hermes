import { describe, expect, test } from 'bun:test'
import { AppError } from '../../errors'
import { assertTenantAccess, assertTenantManage } from '../roles'

const superAdmin = { id: 's', role: 'super_admin' as const, tenantId: null }
const admin = { id: 'a', role: 'admin' as const, tenantId: 't1' }
const user = { id: 'u', role: 'user' as const, tenantId: 't1' }

const statusOf = (run: () => void) => {
    try {
        run()
        return 200
    } catch (error) {
        return error instanceof AppError ? error.statusCode : 500
    }
}

describe('escopo de tenant', () => {
    test('super_admin acessa qualquer tenant', () => {
        expect(statusOf(() => assertTenantManage(superAdmin, 't9'))).toBe(200)
    })
    test('outro tenant é 404, nunca 403', () => {
        expect(statusOf(() => assertTenantAccess(admin, 't2'))).toBe(404)
        expect(statusOf(() => assertTenantManage(user, 't2'))).toBe(404)
    })
    test('user lê o próprio tenant mas não escreve', () => {
        expect(statusOf(() => assertTenantAccess(user, 't1'))).toBe(200)
        expect(statusOf(() => assertTenantManage(user, 't1'))).toBe(403)
        expect(statusOf(() => assertTenantManage(admin, 't1'))).toBe(200)
    })
})

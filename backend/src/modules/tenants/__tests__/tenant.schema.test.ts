import { describe, expect, test } from 'bun:test'
import { createTenantSchema, updateTenantSchema } from '../schemas/tenant.schema'

describe('schemas de tenant', () => {
    test('PATCH que não menciona o contrato IXC não o apaga', () => {
        expect(updateTenantSchema.parse({ status: 'blocked' })).toEqual({ status: 'blocked' })
    })
    test('criação sem contrato IXC grava nulo', () => {
        const input = createTenantSchema.parse({
            name: 'X',
            sipDomain: 'x.voip.exemplo.com.br',
            maxInbound: 1,
            maxOutbound: 1,
            routePlanId: 'p',
        })
        expect(input.ixcContractId).toBeNull()
    })
})

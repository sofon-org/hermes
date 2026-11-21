import { describe, expect, test } from 'bun:test'
import { createDidSchema, updateDidSchema } from '../schemas/did.schema'

describe('schemas de DID', () => {
    test('PATCH só da porta não apaga a conta de destino', () => {
        expect(updateDidSchema.parse({ destinationPort: 5070 })).toEqual({ destinationPort: 5070 })
    })
    test('trocar o alvo exige o tipo junto', () => {
        expect(updateDidSchema.safeParse({ destinationSipAccountId: 'c' }).success).toBe(false)
        expect(
            updateDidSchema.safeParse({ destinationType: 'sip_account', destinationSipAccountId: 'c' }).success,
        ).toBe(true)
    })
    test('criação preenche com nulo o que não veio', () => {
        const input = createDidSchema.parse({
            number: '+551130001000',
            tenantId: 't',
            destinationType: 'sip_account',
            destinationSipAccountId: 'c',
        })
        expect(input).toMatchObject({ number: '551130001000', destinationAddress: null, destinationPort: null })
    })
})

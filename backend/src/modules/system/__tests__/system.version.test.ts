import { describe, expect, test } from 'bun:test'
import { isNewer } from '../system.version'

describe('isNewer', () => {
    test('compara cada parte como número', () => {
        expect(isNewer('0.10.0', '0.9.9')).toBe(true)
        expect(isNewer('1.0.0', '0.99.99')).toBe(true)
        expect(isNewer('0.1.1', '0.1.0')).toBe(true)
    })
    test('igual ou menor não é atualização', () => {
        expect(isNewer('0.1.0', '0.1.0')).toBe(false)
        expect(isNewer('0.1.0', '0.2.0')).toBe(false)
    })
    test('aceita prefixo v e partes faltando', () => {
        expect(isNewer('v0.2', '0.1.9')).toBe(true)
        expect(isNewer('v0.1', '0.1.0')).toBe(false)
    })
})

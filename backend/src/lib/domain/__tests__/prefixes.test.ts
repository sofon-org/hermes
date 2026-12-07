import { describe, expect, test } from 'bun:test'
import { blockedPrefixesSchema, MAX_BLOCKED_PREFIXES } from '../prefixes'

describe('blockedPrefixesSchema', () => {
    test('aceita lista vazia e prefixos de 1 a 15 dígitos', () => {
        expect(blockedPrefixesSchema.parse([])).toEqual([])
        expect(blockedPrefixesSchema.parse(['5511987', '5', '123456789012345'])).toHaveLength(3)
    })

    test('recusa "+", letras, vazio e mais de 15 dígitos', () => {
        for (const bad of ['+55', '55a', '', '1234567890123456', '55 11'])
            expect(blockedPrefixesSchema.safeParse([bad]).success).toBe(false)
    })

    test('recusa prefixo repetido', () => {
        expect(blockedPrefixesSchema.safeParse(['55', '55']).success).toBe(false)
    })

    test('limita o tamanho da lista', () => {
        const list = Array.from({ length: MAX_BLOCKED_PREFIXES + 1 }, (_, i) => String(i + 1))
        expect(blockedPrefixesSchema.safeParse(list).success).toBe(false)
        expect(blockedPrefixesSchema.safeParse(list.slice(0, MAX_BLOCKED_PREFIXES)).success).toBe(true)
    })
})

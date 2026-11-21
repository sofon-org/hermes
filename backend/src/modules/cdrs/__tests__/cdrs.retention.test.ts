import { describe, expect, test } from 'bun:test'
import { expiredPartitions } from '../cdrs.retention'

describe('expiredPartitions', () => {
    const names = ['cdrs_default', 'cdrs_2024_10', 'cdrs_2024_11', 'cdrs_2024_12', 'cdrs_2026_11', 'outra_tabela']

    test('apaga só os meses inteiros antes do corte de 24 meses', () => {
        expect(expiredPartitions(names, new Date('2026-11-21T12:00:00Z'), 24)).toEqual(['cdrs_2024_10'])
    })
    test('nunca inclui a partição default nem nome fora do padrão', () => {
        expect(expiredPartitions(names, new Date('2030-01-01T00:00:00Z'), 1)).not.toContain('cdrs_default')
        expect(expiredPartitions(names, new Date('2030-01-01T00:00:00Z'), 1)).not.toContain('outra_tabela')
    })
})

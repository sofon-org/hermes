import { describe, expect, test } from 'bun:test'
import { createTrunkRateSchema, importTrunkRatesSchema, updateTrunkRateSchema } from '../schemas/trunk-rate.schema'
import { validateImportRows } from '../trunk-rates.import'

describe('schemas de tarifa', () => {
    test('criação: incremento padrão 1 e "+" do prefixo cai', () => {
        expect(createTrunkRateSchema.parse({ prefix: '+5511', costPerMinute: 0.05 })).toEqual({
            prefix: '5511',
            costPerMinute: 0.05,
            connectionFee: 0,
            minSeconds: 0,
            incrementSeconds: 1,
        })
    })
    test('taxa de discagem e mínimo: faixas e casas', () => {
        const ok = { prefix: '55', costPerMinute: 1 }
        expect(createTrunkRateSchema.parse({ ...ok, connectionFee: 0.05, minSeconds: 30 })).toMatchObject({
            connectionFee: 0.05,
            minSeconds: 30,
        })
        for (const extra of [
            { connectionFee: -1 },
            { connectionFee: 0.1234567 },
            { minSeconds: -1 },
            { minSeconds: 3601 },
            { minSeconds: 1.5 },
        ])
            expect(createTrunkRateSchema.safeParse({ ...ok, ...extra }).success).toBe(false)
        expect(createTrunkRateSchema.safeParse({ ...ok, minSeconds: 0, connectionFee: 0 }).success).toBe(true)
    })
    test('recusa prefixo com letra, vazio ou longo demais', () => {
        for (const prefix of ['55a', '', '1'.repeat(33)])
            expect(createTrunkRateSchema.safeParse({ prefix, costPerMinute: 1 }).success).toBe(false)
    })
    test('recusa custo negativo e com mais de 6 casas', () => {
        expect(createTrunkRateSchema.safeParse({ prefix: '55', costPerMinute: -0.01 }).success).toBe(false)
        expect(createTrunkRateSchema.safeParse({ prefix: '55', costPerMinute: 0.1234567 }).success).toBe(false)
        expect(createTrunkRateSchema.safeParse({ prefix: '55', costPerMinute: 0.123456 }).success).toBe(true)
        expect(createTrunkRateSchema.safeParse({ prefix: '55', costPerMinute: 0 }).success).toBe(true)
    })
    test('incremento de 1 a 3600', () => {
        for (const incrementSeconds of [0, 3601, 1.5])
            expect(createTrunkRateSchema.safeParse({ prefix: '55', costPerMinute: 1, incrementSeconds }).success).toBe(
                false,
            )
        expect(
            createTrunkRateSchema.safeParse({ prefix: '55', costPerMinute: 1, incrementSeconds: 3600 }).success,
        ).toBe(true)
    })
    test('PATCH só do custo não apaga o incremento (sem default na edição)', () => {
        expect(updateTrunkRateSchema.parse({ costPerMinute: 0.2 })).toEqual({ costPerMinute: 0.2 })
        expect(updateTrunkRateSchema.parse({ minSeconds: 30, connectionFee: 0.1 })).toEqual({
            minSeconds: 30,
            connectionFee: 0.1,
        })
        expect(updateTrunkRateSchema.safeParse({}).success).toBe(false)
    })
    test('import: modo obrigatório, ao menos uma linha, campo desconhecido recusado', () => {
        const row = { prefix: '55', costPerMinute: 1 }
        expect(importTrunkRatesSchema.safeParse({ rows: [row], mode: 'merge' }).success).toBe(true)
        expect(importTrunkRatesSchema.safeParse({ rows: [row] }).success).toBe(false)
        expect(importTrunkRatesSchema.safeParse({ rows: [], mode: 'merge' }).success).toBe(false)
        expect(importTrunkRatesSchema.safeParse({ rows: [row], mode: 'replace', extra: 1 }).success).toBe(false)
    })
})

describe('validateImportRows', () => {
    test('aceita número ou texto de CSV (vírgula decimal, "+", espaços, incremento vazio)', () => {
        const { valid, rejected } = validateImportRows([
            { prefix: '5511', costPerMinute: '0,05', incrementSeconds: '' },
            { prefix: ' +5521 ', costPerMinute: 0.07, incrementSeconds: '6' },
            { prefix: 5531, costPerMinute: '1', incrementSeconds: 60 },
        ])
        expect(rejected).toEqual([])
        expect(valid).toEqual([
            { prefix: '5511', costPerMinute: 0.05, connectionFee: 0, minSeconds: 0, incrementSeconds: 1 },
            { prefix: '5521', costPerMinute: 0.07, connectionFee: 0, minSeconds: 0, incrementSeconds: 6 },
            { prefix: '5531', costPerMinute: 1, connectionFee: 0, minSeconds: 0, incrementSeconds: 60 },
        ])
    })
    test('CSV completo (prefixo;custo;incremento;minimo;taxa), vírgula decimal e colunas novas vazias', () => {
        const { valid, rejected } = validateImportRows([
            { prefix: '55', costPerMinute: '0,6', incrementSeconds: '6', minSeconds: '30', connectionFee: '0,05' },
            { prefix: '56', costPerMinute: '0,6', incrementSeconds: '6', minSeconds: '', connectionFee: '' },
            { prefix: '57', costPerMinute: 1, minSeconds: 3601 },
            { prefix: '58', costPerMinute: 1, connectionFee: 'x' },
            { prefix: '59', costPerMinute: 1, minSeconds: 'x' },
        ])
        expect(valid).toEqual([
            { prefix: '55', costPerMinute: 0.6, connectionFee: 0.05, minSeconds: 30, incrementSeconds: 6 },
            { prefix: '56', costPerMinute: 0.6, connectionFee: 0, minSeconds: 0, incrementSeconds: 6 },
        ])
        expect(rejected.map((item) => item.row)).toEqual([3, 4, 5])
        expect(rejected[1]?.reason).toBe('validation.rate_fee_invalid')
        expect(rejected[2]?.reason).toBe('validation.rate_min_invalid')
    })
    test('recusa a linha ruim com a posição e o motivo e segue com as outras', () => {
        const { valid, rejected } = validateImportRows([
            { prefix: '55', costPerMinute: 0.05 },
            { prefix: 'abc', costPerMinute: 0.05 },
            { prefix: '5511', costPerMinute: 'caro' },
            { prefix: '5521', costPerMinute: -1 },
            { prefix: '5531', costPerMinute: 0.1, incrementSeconds: 0 },
            { prefix: '5541', costPerMinute: 0.1, incrementSeconds: 'x' },
        ])
        expect(valid.map((rate) => rate.prefix)).toEqual(['55'])
        expect(rejected.map((item) => item.row)).toEqual([2, 3, 4, 5, 6])
        expect(rejected[0]?.reason).toBe('validation.prefix_length')
        expect(rejected[1]).toMatchObject({ prefix: '5511', reason: 'validation.rate_cost_invalid' })
        expect(rejected[4]?.reason).toBe('validation.rate_increment_invalid')
    })
    test('prefixo repetido no arquivo: vale a primeira linha, a outra é recusada', () => {
        const { valid, rejected } = validateImportRows([
            { prefix: '55', costPerMinute: 0.05 },
            { prefix: '+55', costPerMinute: 0.09 },
        ])
        expect(valid).toEqual([
            { prefix: '55', costPerMinute: 0.05, connectionFee: 0, minSeconds: 0, incrementSeconds: 1 },
        ])
        expect(rejected).toEqual([{ row: 2, prefix: '55', reason: 'validation.duplicate_prefix' }])
    })
})

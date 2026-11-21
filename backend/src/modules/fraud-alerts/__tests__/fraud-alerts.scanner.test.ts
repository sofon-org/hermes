import { describe, expect, test } from 'bun:test'
import { overLimit, parseCallRates } from '../fraud-alerts.scanner'

const dump = [
    {
        entry: 1,
        size: 2,
        slot: [
            { name: 'conta1::29920000', value: 42, type: 'int' },
            { name: 'conta2::29920000', value: '3', type: 'str' },
        ],
    },
    { entry: 2, size: 1, slot: [{ name: 'lixo', value: 1 }] },
]

describe('parseCallRates', () => {
    test('lê conta, minuto e chamadas do dump do htable (int ou texto)', () => {
        expect(parseCallRates(dump)).toEqual([
            { sipAccountId: 'conta1', minute: 29920000, calls: 42 },
            { sipAccountId: 'conta2', minute: 29920000, calls: 3 },
        ])
    })
    test('resposta fora do formato vira lista vazia', () => {
        expect(parseCallRates(null)).toEqual([])
        expect(parseCallRates({ error: 'x' })).toEqual([])
    })
})

describe('overLimit', () => {
    test('só quem passou do limite (estritamente maior)', () => {
        expect(overLimit(parseCallRates(dump), 3).map((rate) => rate.sipAccountId)).toEqual(['conta1'])
        expect(overLimit(parseCallRates(dump), 42)).toEqual([])
    })
})

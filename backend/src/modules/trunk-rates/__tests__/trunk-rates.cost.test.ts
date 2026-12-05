import { describe, expect, test } from 'bun:test'
import { estimateCdrCost, estimateCost, findLongestRate, indexRates, type Rate, rateOfCdr } from '../trunk-rates.cost'

const rate = (
    prefix: string,
    costPerMinute: number,
    incrementSeconds = 1,
    minSeconds = 0,
    connectionFee = 0,
): Rate => ({
    prefix,
    costPerMinute,
    connectionFee,
    minSeconds,
    incrementSeconds,
})

describe('findLongestRate', () => {
    const index = indexRates([rate('55', 0.05), rate('5511', 0.04), rate('55119', 0.1)])
    test('o prefixo mais longo que casa vence', () => {
        expect(findLongestRate(index, '5511987654321')?.prefix).toBe('55119')
        expect(findLongestRate(index, '551130001000')?.prefix).toBe('5511')
        expect(findLongestRate(index, '552133334444')?.prefix).toBe('55')
    })
    test('destino igual ao prefixo casa; sem prefixo que case, nulo', () => {
        expect(findLongestRate(index, '5511')?.prefix).toBe('5511')
        expect(findLongestRate(index, '190')).toBeNull()
        expect(findLongestRate(index, '')).toBeNull()
    })
})

describe('estimateCost', () => {
    test('incremento de 1 s cobra o segundo exato', () => {
        expect(estimateCost(90, rate('55', 0.06))).toBe(0.09)
    })
    test('incremento de 60 s arredonda para o minuto cheio', () => {
        expect(estimateCost(61, rate('55', 0.06, 60))).toBe(0.12)
        expect(estimateCost(60, rate('55', 0.06, 60))).toBe(0.06)
    })
    test('incremento de 6 s sobe para o próximo bloco', () => {
        // 13 s -> 18 s = 0,3 min
        expect(estimateCost(13, rate('55', 0.1, 6))).toBe(0.03)
    })
    test('mínimo/incremento 30/6: abaixo do mínimo cobra 30 s, depois sobe de 6 em 6', () => {
        const r = rate('55', 0.6, 6, 30)
        expect(estimateCost(5, r)).toBe(0.3)
        expect(estimateCost(30, r)).toBe(0.3)
        expect(estimateCost(31, r)).toBe(0.36)
        expect(estimateCost(42, r)).toBe(0.42)
    })
    test('taxa de discagem soma uma vez por chamada atendida', () => {
        expect(estimateCost(60, rate('55', 0.06, 1, 0, 0.1))).toBe(0.16)
        expect(estimateCost(10, rate('55', 0.6, 6, 30, 0.05))).toBe(0.35)
    })
    test('chamada sem duração custa zero', () => {
        expect(estimateCost(0, rate('55', 0.06, 60))).toBe(0)
        expect(estimateCost(0, rate('55', 0.06, 6, 30, 0.1))).toBe(0)
    })
    test('arredonda em seis casas', () => {
        expect(estimateCost(1, rate('55', 0.000001))).toBe(0)
        expect(estimateCost(100, rate('55', 0.333333))).toBe(0.555555)
    })
})

describe('estimateCdrCost', () => {
    const rates = new Map([['t1', indexRates([rate('55', 0.06), rate('5511', 0.12)])]])
    const base = { direction: 'outbound', trunkId: 't1', dst: '5511987654321', duration: 60 }
    test('usa a tarifa do tronco que atendeu, no prefixo mais longo', () => {
        expect(estimateCdrCost(base, rates)).toBe(0.12)
        expect(estimateCdrCost({ ...base, dst: '552133334444' }, rates)).toBe(0.06)
    })
    test('nulo sem tronco, sem destino, sem tarifa, tronco sem tabela ou fora da saída', () => {
        expect(estimateCdrCost({ ...base, trunkId: null }, rates)).toBeNull()
        expect(estimateCdrCost({ ...base, dst: null }, rates)).toBeNull()
        expect(estimateCdrCost({ ...base, dst: '190' }, rates)).toBeNull()
        expect(estimateCdrCost({ ...base, trunkId: 't2' }, rates)).toBeNull()
        expect(estimateCdrCost({ ...base, direction: 'inbound' }, rates)).toBeNull()
    })
    test('chamada não atendida (duração 0) custa zero', () => {
        expect(estimateCdrCost({ ...base, duration: 0 }, rates)).toBe(0)
    })
})

describe('rateOfCdr', () => {
    const rates = new Map([['t1', indexRates([rate('55', 0.6, 6, 30, 0.05)])]])
    const base = { direction: 'outbound', trunkId: 't1', dst: '5511987654321', duration: 12 }
    test('devolve custo e a tarifa aplicada', () => {
        expect(rateOfCdr(base, rates)).toEqual({
            estimatedCost: 0.35,
            appliedRate: { prefix: '55', costPerMinute: 0.6, connectionFee: 0.05, minSeconds: 30, incrementSeconds: 6 },
        })
    })
    test('sem tarifa ou fora da saída: tudo nulo', () => {
        expect(rateOfCdr({ ...base, dst: '190' }, rates)).toEqual({ estimatedCost: null, appliedRate: null })
        expect(rateOfCdr({ ...base, direction: 'inbound' }, rates)).toEqual({ estimatedCost: null, appliedRate: null })
    })
})

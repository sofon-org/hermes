import { describe, expect, test } from 'bun:test'
import { contractAllowsCalls, decideChange, exceedsBlockRatio } from '../ixc.status'

const active = { id: 't', status: 'active' as const, blockedBy: null }
const blockedByIxc = { id: 't', status: 'blocked' as const, blockedBy: 'ixc' as const }
const blockedManually = { id: 't', status: 'blocked' as const, blockedBy: 'manual' as const }

describe('contractAllowsCalls', () => {
    test('contrato ativo com internet ativa ou aguardando assinatura libera', () => {
        expect(contractAllowsCalls({ status: 'A', internetStatus: 'A' })).toBe(true)
        expect(contractAllowsCalls({ status: 'A', internetStatus: 'AA' })).toBe(true)
    })
    test('financeiro em atraso, bloqueios e desativado barram', () => {
        for (const internetStatus of ['FA', 'CA', 'CM', 'D']) {
            expect(contractAllowsCalls({ status: 'A', internetStatus })).toBe(false)
        }
    })
    test('contrato que não está ativo barra', () => {
        for (const status of ['P', 'I', 'N', 'D'])
            expect(contractAllowsCalls({ status, internetStatus: 'A' })).toBe(false)
    })
})

describe('decideChange', () => {
    test('inadimplente ativo é bloqueado pelo ixc', () => {
        expect(decideChange(active, { status: 'A', internetStatus: 'FA' })).toEqual({ id: 't', to: 'blocked' })
    })
    test('pagou: bloqueio do ixc é desfeito', () => {
        expect(decideChange(blockedByIxc, { status: 'A', internetStatus: 'A' })).toEqual({ id: 't', to: 'active' })
    })
    test('bloqueio manual nunca é desfeito pela sincronização', () => {
        expect(decideChange(blockedManually, { status: 'A', internetStatus: 'A' })).toBeNull()
    })
    test('contrato não lido (IXC fora ou não encontrado) não muda nada', () => {
        expect(decideChange(active, null)).toBeNull()
        expect(decideChange(blockedByIxc, null)).toBeNull()
    })
    test('sem mudança quando o estado já bate', () => {
        expect(decideChange(active, { status: 'A', internetStatus: 'A' })).toBeNull()
        expect(decideChange(blockedByIxc, { status: 'I', internetStatus: 'D' })).toBeNull()
    })
})

describe('exceedsBlockRatio', () => {
    const block = (count: number) =>
        Array.from({ length: count }, (_, index) => ({ id: String(index), to: 'blocked' as const }))
    test('bloquear mais de 30% de muitos tenants aborta', () => {
        expect(exceedsBlockRatio(block(4), 10, 0.3)).toBe(true)
        expect(exceedsBlockRatio(block(3), 10, 0.3)).toBe(false)
    })
    test('desbloqueio não conta e poucos tenants sempre passam', () => {
        expect(exceedsBlockRatio([{ id: 'a', to: 'active' }], 10, 0)).toBe(false)
        expect(exceedsBlockRatio(block(5), 5, 0.3)).toBe(false)
    })
})

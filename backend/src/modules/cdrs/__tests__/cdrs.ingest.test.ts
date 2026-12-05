import { describe, expect, test } from 'bun:test'
import { createBatcher } from '../cdrs.batcher'
import { cdrMessageSchema, toCdrRow } from '../cdrs.ingest'

const base = {
    callId: 'abc@host',
    direction: 'outbound',
    tenantId: 't1',
    sipAccountId: '',
    trunkId: 'tr1',
    did: '',
    src: '1199',
    dst: '5511',
    startedAt: '1700000000',
    answeredAt: '1700000005',
    endedAt: '1700000065',
    sipCode: '200',
    q850Cause: '16',
    rejectIp: '',
}

describe('cdrMessageSchema', () => {
    test('texto do Kamailio vira linha: vazio é nulo, segundos viram data', () => {
        const row = toCdrRow(cdrMessageSchema.parse(base))
        expect(row.sipAccountId).toBeNull()
        expect(row.rejectIp).toBeNull()
        expect(row.q850Cause).toBe(16)
        expect(row.startedAt.getTime()).toBe(1700000000_000)
        expect(row.answeredAt?.getTime()).toBe(1700000005_000)
        expect(row.duration).toBe(60)
    })

    test('chamada não atendida: sem answeredAt nem q850', () => {
        const row = toCdrRow(cdrMessageSchema.parse({ ...base, answeredAt: '', q850Cause: '', sipCode: '486' }))
        expect(row.answeredAt).toBeNull()
        expect(row.q850Cause).toBeNull()
        expect(row.sipCode).toBe(486)
    })

    test('direção inválida e call-id vazio são recusados', () => {
        expect(cdrMessageSchema.safeParse({ ...base, direction: 'x' }).success).toBe(false)
        expect(cdrMessageSchema.safeParse({ ...base, callId: '' }).success).toBe(false)
    })
})

describe('createBatcher', () => {
    test('junta itens em um flush só e resolve todos depois dele', async () => {
        const flushes: number[][] = []
        const batcher = createBatcher<number>({
            flush: async (items) => void flushes.push(items),
            maxSize: 3,
            waitMs: 20,
        })
        await Promise.all([batcher.add(1), batcher.add(2), batcher.add(3), batcher.add(4)])
        expect(flushes).toEqual([[1, 2, 3], [4]])
    })

    test('flush que falha rejeita todos os itens do lote', async () => {
        const batcher = createBatcher<number>({
            flush: async () => {
                throw new Error('banco fora')
            },
            maxSize: 10,
            waitMs: 5,
        })
        const results = await Promise.allSettled([batcher.add(1), batcher.add(2)])
        expect(results.map((r) => r.status)).toEqual(['rejected', 'rejected'])
    })
})

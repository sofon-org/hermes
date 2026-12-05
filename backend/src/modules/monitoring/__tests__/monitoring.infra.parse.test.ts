// Parsers dos RPCs de infraestrutura do Kamailio.
import { describe, expect, test } from 'bun:test'
import { parseHtable, parsePikeTop, parseRtpengines, parseShm, parseStats } from '../monitoring.infra.parse'

describe('parseHtable', () => {
    test('achata os baldes em chave e valor', () => {
        const dump = [
            { entry: 1, size: 1, slot: [{ name: '9.9.9.9', value: '3', type: 'str' }] },
            {
                entry: 2,
                size: 2,
                slot: [
                    { name: '1.1.1.1', value: '31' },
                    { name: '2.2.2.2', value: '1' },
                ],
            },
        ]
        expect(parseHtable(dump)).toEqual([
            { key: '9.9.9.9', value: '3' },
            { key: '1.1.1.1', value: '31' },
            { key: '2.2.2.2', value: '1' },
        ])
    })
    test('formato inesperado vira lista vazia', () => {
        expect(parseHtable(null)).toEqual([])
        expect(parseHtable([{ slot: 'x' }, 7])).toEqual([])
    })
})

describe('parsePikeTop', () => {
    test('ordena por hits, usando o maior entre as duas janelas', () => {
        const top = {
            max_hits: 40,
            list: [{ ip_addr: 'a', leaf_hits: [1, 5] }, { ip_addr: 'b', leaf_hits: [9, 2] }, { x: 1 }],
        }
        expect(parsePikeTop(top)).toEqual([
            { ip: 'b', hits: 9 },
            { ip: 'a', hits: 5 },
        ])
    })
    test('sem lista devolve vazio', () => {
        expect(parsePikeTop({})).toEqual([])
        expect(parsePikeTop(undefined)).toEqual([])
    })
})

describe('parseStats', () => {
    test('lê "nome = valor"', () => {
        expect(parseStats(['core:rcv_requests = 4801', 'lixo', 'core:drop_requests = 0'])).toEqual({
            'core:rcv_requests': 4801,
            'core:drop_requests': 0,
        })
    })
})

describe('parseShm e parseRtpengines', () => {
    test('memória usada e total', () => {
        expect(parseShm({ total: 100, real_used: 25 })).toEqual({ totalBytes: 100, usedBytes: 25 })
        expect(parseShm({})).toBeNull()
    })
    test('instâncias do RTPengine', () => {
        expect(
            parseRtpengines([
                { url: 'udp:x:22222', active: true, disabled: false },
                { url: 'udp:y', active: false },
            ]),
        ).toEqual([
            { url: 'udp:x:22222', active: true, disabled: false },
            { url: 'udp:y', active: false, disabled: false },
        ])
        expect(parseRtpengines('x')).toEqual([])
    })
})

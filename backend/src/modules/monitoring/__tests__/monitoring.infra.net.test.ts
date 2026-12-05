// Bencode do RTPengine, estatísticas de mídia, /proc/net/dev e taxa entre leituras.
import { describe, expect, test } from 'bun:test'
import { createRateTracker, decodeBencode, parseNetDev, parseRtpengineStats } from '../monitoring.infra.net'

describe('decodeBencode', () => {
    test('inteiro, string, lista e dicionário aninhados', () => {
        expect(decodeBencode('d1:ai7e1:bl3:abci-2eee')).toEqual({ a: 7, b: ['abc', -2] })
    })
    test('truncado lança erro', () => {
        expect(() => decodeBencode('d1:ai7e')).toThrow()
    })
})

describe('parseRtpengineStats', () => {
    test('lê taxas atuais e totais', () => {
        const response = decodeBencode(
            'd10:statisticsd17:currentstatisticsd11:sessionsowni3e8:byteratei16000e10:packetratei100e9:errorratei0ee15:totalstatisticsd12:relayedbytesi5000e14:relayedpacketsi50e19:relayedpacketerrorsi1e12:packets_losti2eeee',
        )
        expect(parseRtpengineStats(response)).toEqual({
            sessions: 3,
            bytesPerSecond: 16000,
            packetsPerSecond: 100,
            errorsPerSecond: 0,
            relayedBytes: 5000,
            relayedPackets: 50,
            packetErrors: 1,
            packetsLost: 2,
        })
    })
    test('resposta vazia vira tudo nulo', () => {
        expect(parseRtpengineStats({}).bytesPerSecond).toBeNull()
    })
})

describe('parseNetDev', () => {
    const header = 'Inter-|   Receive\n face |bytes packets errs drop fifo frame compressed multicast|bytes packets\n'
    test('soma só placas reais', () => {
        const dev = `${header}    lo: 999 1 0 0 0 0 0 0 999 1 0 0 0 0 0 0\n  eth0: 100 1 0 0 0 0 0 0 40 1 0 0 0 0 0 0\ndocker0: 777 1 0 0 0 0 0 0 777 1 0 0 0 0 0 0\n  ens3: 50 1 0 0 0 0 0 0 10 1 0 0 0 0 0 0\n`
        expect(parseNetDev(dev)).toEqual({ rxBytes: 150, txBytes: 50 })
    })
    test('sem placa real devolve nulo', () => {
        expect(parseNetDev(`${header}    lo: 1 1 0 0 0 0 0 0 1 1 0 0 0 0 0 0\n`)).toBeNull()
    })
})

describe('createRateTracker', () => {
    test('primeira leitura vazia, depois bytes por segundo; contador que cai zera', () => {
        const track = createRateTracker()
        expect(track([100, 0], 0)).toBeNull()
        expect(track([300, 50], 2000)).toEqual([100, 25])
        expect(track([10, 0], 4000)).toBeNull()
    })
})

import { describe, expect, test } from 'bun:test'
import { csvCell, toCsv } from '../cdrs.csv'

describe('csvCell', () => {
    test('nulo vira vazio e número vira texto', () => {
        expect(csvCell(null)).toBe('')
        expect(csvCell(42)).toBe('42')
    })
    test('aspas, ; e quebra de linha vão entre aspas', () => {
        expect(csvCell('a;b')).toBe('"a;b"')
        expect(csvCell('diz "oi"')).toBe('"diz ""oi"""')
    })
    test('fórmula do Excel é neutralizada (CSV injection)', () => {
        expect(csvCell('=HYPERLINK("x")')).toBe(`"'=HYPERLINK(""x"")"`)
        expect(csvCell('+5511')).toBe("'+5511")
    })
})

describe('toCsv', () => {
    test('cabeçalho e uma linha por registro', () => {
        const csv = toCsv([
            {
                id: 1,
                callId: 'c1',
                direction: 'outbound',
                tenantId: 't',
                sipAccountId: null,
                trunkId: null,
                did: null,
                src: '551130001000',
                dst: '5511987654321',
                startedAt: '2026-11-21T00:00:00.000Z',
                answeredAt: null,
                endedAt: '2026-11-21T00:00:05.000Z',
                duration: 0,
                sipCode: 503,
                q850Cause: 38,
                rejectIp: '203.0.113.7',
                estimatedCost: 0.0125,
            },
        ])
        const [header, line] = csv.split('\n')
        expect(header?.split(';')).toHaveLength(17)
        expect(line).toBe(
            '1;c1;outbound;t;;;;551130001000;5511987654321;2026-11-21T00:00:00.000Z;;2026-11-21T00:00:05.000Z;0;503;38;203.0.113.7;0.0125',
        )
    })
})

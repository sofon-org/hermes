import { describe, expect, test } from 'bun:test'
import { buildUptime } from '../monitoring.uptime'

const now = new Date('2026-12-05T12:00:00Z')
const hoursAgo = (hours: number) => new Date(now.getTime() - hours * 3_600_000)

describe('buildUptime', () => {
    test('sem mudança e no ar há dias: 48 blocos no ar e 100%', () => {
        const result = buildUptime({ changes: [], current: 'up', since: hoursAgo(72), now })
        expect(result.blocks).toHaveLength(48)
        expect(result.blocks.every((block) => block === 'up')).toBe(true)
        expect(result.percent).toBe(100)
    })

    test('caiu há 3 h e segue caído: últimos 6 blocos caídos, antes no ar', () => {
        const result = buildUptime({
            changes: [{ at: hoursAgo(3), state: 'down', previousSeconds: 5 * 3600 }],
            current: 'down',
            since: hoursAgo(3),
            now,
        })
        expect(result.blocks.slice(-6).every((block) => block === 'down')).toBe(true)
        expect(result.blocks.slice(-8, -6).every((block) => block === 'up')).toBe(true)
        // conhecido desde 8 h atrás: 5 h no ar e 3 h caído
        expect(result.percent).toBe(62.5)
        expect(result.blocks[0]).toBe('unknown')
    })

    test('caiu e voltou: o buraco aparece e a disponibilidade desconta só o buraco', () => {
        const result = buildUptime({
            changes: [
                { at: hoursAgo(10), state: 'down', previousSeconds: 20 * 3600 },
                { at: hoursAgo(9), state: 'up', previousSeconds: 3600 },
            ],
            current: 'up',
            since: hoursAgo(9),
            now,
        })
        expect(result.blocks.filter((block) => block === 'down')).toHaveLength(2)
        expect(result.percent).toBe(95.8)
    })

    test('primeira queda sem histórico anterior: antes dela é desconhecido', () => {
        const result = buildUptime({
            changes: [{ at: hoursAgo(1), state: 'down', previousSeconds: null }],
            current: 'down',
            since: hoursAgo(1),
            now,
        })
        expect(result.blocks.slice(0, 46).every((block) => block === 'unknown')).toBe(true)
        expect(result.percent).toBe(0)
    })

    test('tronco recém-criado: tudo desconhecido e sem porcentagem inventada', () => {
        const result = buildUptime({ changes: [], current: 'up', since: now, now })
        expect(result.blocks.every((block) => block === 'unknown')).toBe(true)
        expect(result.percent).toBeNull()
    })
})

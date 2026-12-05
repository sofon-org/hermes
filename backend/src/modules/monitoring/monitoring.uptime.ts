// Disponibilidade de um tronco nas últimas 24 h em blocos de 30 min, calculada das mudanças de estado já gravadas
// (monitor_events): não há tabela nova nem amostra por sonda. Pura: o service só entrega os eventos.

export type UptimeBlock = 'up' | 'down' | 'unknown'
export type StateChange = { at: Date; state: 'up' | 'down'; previousSeconds: number | null }

export const BLOCK_MINUTES = 30
export const WINDOW_HOURS = 24
const BLOCK_COUNT = (WINDOW_HOURS * 60) / BLOCK_MINUTES

type Segment = { from: number; to: number; state: 'up' | 'down' }

// Do que se sabe: antes do primeiro dado o bloco é "unknown" (o Hermes ainda não monitorava), nunca "up" por chute.
export const buildUptime = (input: { changes: StateChange[]; current: 'up' | 'down'; since: Date; now: Date }) => {
    const blockMs = BLOCK_MINUTES * 60_000
    const end = input.now.getTime()
    const start = end - BLOCK_COUNT * blockMs
    const changes = [...input.changes].sort((a, b) => a.at.getTime() - b.at.getTime())
    const first = changes[0]

    // Sem mudança na janela o estado atual vale desde `since`; com mudança, antes da primeira vale o estado oposto
    // (tronco só tem dois estados) pelo tempo que o evento diz que durou.
    const knownFrom = first
        ? Math.min(input.since.getTime(), first.at.getTime() - (first.previousSeconds ?? 0) * 1000)
        : input.since.getTime()
    const initial = first ? (first.state === 'up' ? 'down' : 'up') : input.current

    const points = [{ t: knownFrom, state: initial }, ...changes.map((c) => ({ t: c.at.getTime(), state: c.state }))]
    const segments: Segment[] = points.map((point, index) => ({
        from: point.t,
        to: points[index + 1]?.t ?? end,
        state: point.state,
    }))

    const overlap = (a: number, b: number, state?: 'up' | 'down') =>
        segments.reduce((total, segment) => {
            if (state && segment.state !== state) return total
            return total + Math.max(0, Math.min(b, segment.to) - Math.max(a, segment.from))
        }, 0)

    const blocks: UptimeBlock[] = Array.from({ length: BLOCK_COUNT }, (_, index) => {
        const from = start + index * blockMs
        const to = from + blockMs
        if (overlap(from, to) === 0) return 'unknown'
        return overlap(from, to, 'down') > 0 ? 'down' : 'up'
    })

    const known = overlap(start, end)
    const down = overlap(start, end, 'down')
    const percent = known > 0 ? Math.round((1 - down / known) * 1000) / 10 : null
    return { percent, blocks }
}

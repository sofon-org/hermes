// Decide o que mudou entre o estado guardado e o estado observado agora. Pura: o service só grava o resultado.
import type { monitorEvents } from '../../db/schema'

export type EntityState = 'up' | 'down' | 'online' | 'offline'
export type EntityType = 'trunk' | 'extension'

export type Observed = {
    entityType: EntityType
    entityId: string
    name: string
    tenantId: string | null
    state: EntityState
    detail: string | null
}
export type Stored = { state: EntityState; since: Date }

export type PlannedEvent = typeof monitorEvents.$inferInsert

export const keyOf = (entityType: EntityType, entityId: string) => `${entityType}:${entityId}`

// Primeira vez que vê a entidade: grava o estado sem alarde, exceto tronco fora do ar (precisa de aviso). Ramal offline na
// primeira leitura não vira evento: subir o Hermes com centenas de telefones desligados não é uma queda.
export const planTransitions = (stored: Map<string, Stored>, observed: Observed[], now: Date) => {
    const events: PlannedEvent[] = []
    const upserts = observed.map((item) => {
        const previous = stored.get(keyOf(item.entityType, item.entityId))
        const changed = previous ? previous.state !== item.state : item.entityType === 'trunk' && item.state === 'down'
        if (changed) {
            events.push({
                entityType: item.entityType,
                entityId: item.entityId,
                name: item.name,
                tenantId: item.tenantId,
                state: item.state,
                at: now,
                previousSeconds: previous
                    ? Math.max(0, Math.round((now.getTime() - previous.since.getTime()) / 1000))
                    : null,
                detail: item.detail,
            })
        }
        return { ...item, since: previous && !changed ? previous.since : now }
    })
    return { events, upserts }
}

const DURATION_UNITS: [number, string][] = [
    [86400, 'd'],
    [3600, 'h'],
    [60, 'min'],
]
export const formatSeconds = (seconds: number) => {
    for (const [size, unit] of DURATION_UNITS) {
        if (seconds >= size) return `${Math.floor(seconds / size)} ${unit}`
    }
    return `${seconds} s`
}

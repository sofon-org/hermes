// Parsers dos RPCs do Kamailio usados na saúde da infraestrutura. Formato inesperado vira vazio, nunca lança.

const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' && value !== null && !Array.isArray(value)

// htable.dump devolve baldes `[{ entry, size, slot: [{ name, value }] }]`; achata em chave e valor.
export const parseHtable = (dump: unknown): Array<{ key: string; value: string }> => {
    if (!Array.isArray(dump)) return []
    const rows: Array<{ key: string; value: string }> = []
    for (const bucket of dump) {
        const slots = isRecord(bucket) && Array.isArray(bucket.slot) ? bucket.slot : []
        for (const slot of slots) {
            if (isRecord(slot) && typeof slot.name === 'string')
                rows.push({ key: slot.name, value: String(slot.value ?? '') })
        }
    }
    return rows
}

// pike.top: IPs com tráfego na janela atual do pike (só clientes; operadoras ficam de fora do controle). `hits` é o maior
// entre a janela anterior e a atual, que é o que o pike compara com o limite.
export const parsePikeTop = (top: unknown): Array<{ ip: string; hits: number }> => {
    const list = isRecord(top) && Array.isArray(top.list) ? top.list : []
    const rows: Array<{ ip: string; hits: number }> = []
    for (const item of list) {
        if (!isRecord(item) || typeof item.ip_addr !== 'string') continue
        const leaf = Array.isArray(item.leaf_hits) ? item.leaf_hits.map(Number).filter(Number.isFinite) : []
        rows.push({ ip: item.ip_addr, hits: leaf.length ? Math.max(...leaf) : 0 })
    }
    return rows.sort((a, b) => b.hits - a.hits)
}

export const parseMaxHits = (top: unknown) =>
    isRecord(top) && Number.isFinite(Number(top.max_hits)) ? Number(top.max_hits) : null

// stats.get_statistics devolve `["core:rcv_requests = 4801"]`.
export const parseStats = (stats: unknown): Record<string, number> => {
    const out: Record<string, number> = {}
    if (!Array.isArray(stats)) return out
    for (const line of stats) {
        const match = /^(\S+)\s*=\s*(-?\d+)/.exec(String(line))
        if (match?.[1] && match[2]) out[match[1]] = Number(match[2])
    }
    return out
}

export const parseShm = (shm: unknown) => {
    if (!isRecord(shm)) return null
    const total = Number(shm.total)
    const used = Number(shm.real_used)
    return total > 0 && Number.isFinite(used) ? { totalBytes: total, usedBytes: used } : null
}

// rtpengine.show: um item por instância configurada; `active` = respondeu ao último ping.
export const parseRtpengines = (show: unknown): Array<{ url: string; active: boolean; disabled: boolean }> =>
    Array.isArray(show)
        ? show.filter(isRecord).map((item) => ({
              url: String(item.url ?? ''),
              active: item.active === true,
              disabled: item.disabled === true,
          }))
        : []

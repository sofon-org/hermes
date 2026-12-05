// Regras puras de tarifa: escolha do prefixo mais longo e custo estimado de uma chamada. Sem banco, testadas à parte.
export type Rate = {
    prefix: string
    costPerMinute: number
    connectionFee: number
    minSeconds: number
    incrementSeconds: number
}

export const MAX_PREFIX_LENGTH = 32

// Tarifas de um tronco indexadas pelo prefixo, para achar o mais longo sem varrer a lista.
export const indexRates = (rates: Rate[]) => new Map(rates.map((rate) => [rate.prefix, rate]))

// Prefixo de tarifa mais longo que casa com o destino (E.164 sem "+"). Nulo se nenhum casa.
export const findLongestRate = (index: ReadonlyMap<string, Rate>, destination: string): Rate | null => {
    for (let length = Math.min(destination.length, MAX_PREFIX_LENGTH); length > 0; length--) {
        const rate = index.get(destination.slice(0, length))
        if (rate) return rate
    }
    return null
}

// Custo de uma chamada ATENDIDA: cobra no mínimo `minSeconds`, sobe para o múltiplo do incremento (30/6 = mínimo 30 s,
// depois de 6 em 6 s) e soma a taxa fixa de discagem. Seis casas, como a tarifa. Não atendida (duração 0) custa zero.
export const estimateCost = (durationSeconds: number, rate: Rate): number => {
    if (durationSeconds <= 0) return 0
    const billedSeconds =
        Math.ceil(Math.max(durationSeconds, rate.minSeconds) / rate.incrementSeconds) * rate.incrementSeconds
    return Math.round((rate.connectionFee + (billedSeconds / 60) * rate.costPerMinute) * 1e6) / 1e6
}

export type AppliedRate = Rate

// Custo estimado e tarifa usada num CDR: só chamada de saída, com tronco e com tarifa que cubra o destino. Senão nulos.
export const rateOfCdr = (
    cdr: { direction: string; trunkId: string | null; dst: string | null; duration: number },
    ratesByTrunk: ReadonlyMap<string, ReadonlyMap<string, Rate>>,
): { estimatedCost: number | null; appliedRate: AppliedRate | null } => {
    if (cdr.direction !== 'outbound' || !cdr.trunkId || !cdr.dst) return { estimatedCost: null, appliedRate: null }
    const index = ratesByTrunk.get(cdr.trunkId)
    const rate = index ? findLongestRate(index, cdr.dst) : null
    return rate
        ? { estimatedCost: estimateCost(cdr.duration, rate), appliedRate: { ...rate } }
        : { estimatedCost: null, appliedRate: null }
}

export const estimateCdrCost = (...args: Parameters<typeof rateOfCdr>) => rateOfCdr(...args).estimatedCost

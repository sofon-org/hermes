// Lê os contadores de chamadas por minuto do Kamailio (htable callrate, chave "<conta>::<minuto>") e devolve quem passou
// do limite. Separado do service para testar sem banco nem RPC.
export type CallRate = { sipAccountId: string; minute: number; calls: number }

type HtableDump = { slot?: { name?: unknown; value?: unknown }[] }[]

export const parseCallRates = (dump: unknown): CallRate[] => {
    if (!Array.isArray(dump)) return []
    const rates: CallRate[] = []
    for (const entry of dump as HtableDump) {
        for (const { name, value } of entry.slot ?? []) {
            if (typeof name !== 'string') continue
            const [sipAccountId, minuteText] = name.split('::')
            const minute = Number(minuteText)
            const calls = Number(value)
            if (sipAccountId && Number.isInteger(minute) && Number.isFinite(calls))
                rates.push({ sipAccountId, minute, calls })
        }
    }
    return rates
}

export const overLimit = (rates: CallRate[], limit: number) => rates.filter((rate) => rate.calls > limit)

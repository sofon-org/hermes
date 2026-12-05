// Junta itens que chegam um a um e os grava de uma vez: sai quando o lote enche ou passa `waitMs` do primeiro item. Cada
// `add` só resolve depois do flush do seu lote (o ack da mensagem fica atrás da gravação) e rejeita se o flush falhar.
export const createBatcher = <T>(options: {
    flush: (items: T[]) => Promise<void>
    maxSize: number
    waitMs: number
}) => {
    type Entry = { item: T; resolve: () => void; reject: (error: unknown) => void }
    let pending: Entry[] = []
    let timer: ReturnType<typeof setTimeout> | null = null

    const run = async () => {
        if (timer) clearTimeout(timer)
        timer = null
        const batch = pending
        pending = []
        if (batch.length === 0) return
        try {
            await options.flush(batch.map((entry) => entry.item))
            for (const entry of batch) entry.resolve()
        } catch (error) {
            for (const entry of batch) entry.reject(error)
        }
    }

    return {
        add: (item: T) =>
            new Promise<void>((resolve, reject) => {
                pending.push({ item, resolve, reject })
                if (pending.length >= options.maxSize) void run()
                else timer ??= setTimeout(() => void run(), options.waitMs)
            }),
    }
}

import { describe, expect, test } from 'bun:test'
import { createReloader, fullReload } from '../kamailio.reloader'

const fakeRpc = () => {
    const calls: { method: string; params?: unknown[] }[] = []
    const rpc = async (method: string, params?: unknown[]) => {
        calls.push({ method, params })
    }
    return { calls, rpc }
}

describe('createReloader', () => {
    test('uac sem nenhum registro para carregar não é falha', async () => {
        const rpc = async (method: string) => {
            if (method === 'uac.reg_reload') throw new Error('Kamailio: Failed to shift records - check log messages')
        }
        await expect(createReloader(rpc, 0)(['uac'])).resolves.toBeUndefined()
    })

    test('outro erro do uac continua falhando', async () => {
        const rpc = async () => {
            throw new Error('Kamailio: Database error')
        }
        await expect(createReloader(rpc, 0)(['uac'])).rejects.toThrow('Database error')
    })

    test('agrupa pedidos da mesma janela num reload só por alvo', async () => {
        const { calls, rpc } = fakeRpc()
        const reload = createReloader(rpc, 5)
        await Promise.all([reload(['drouting']), reload(['drouting', 'domain']), reload(['domain'])])
        expect(calls.map((call) => call.method)).toEqual(['domain.reload', 'drouting.reload'])
    })

    test('htable recarrega cada tabela', async () => {
        const { calls, rpc } = fakeRpc()
        await createReloader(rpc, 0)(['htable'])
        expect(calls).toEqual([
            { method: 'htable.reload', params: ['tenant'] },
            { method: 'htable.reload', params: ['acct'] },
            { method: 'htable.reload', params: ['did'] },
        ])
    })

    test('falha do RPC rejeita todos os pedidos da janela', async () => {
        const reload = createReloader(async () => {
            throw new Error('kamailio fora')
        }, 0)
        const results = await Promise.allSettled([reload(['dialplan']), reload(['dialplan'])])
        expect(results.every((result) => result.status === 'rejected')).toBe(true)
    })

    test('nova janela depois de um lote abre outro lote', async () => {
        const { calls, rpc } = fakeRpc()
        const reload = createReloader(rpc, 0)
        await reload(['domain'])
        await reload(['domain'])
        expect(calls).toHaveLength(2)
    })

    test('uac cedo demais é adiado sem segurar o lote', async () => {
        const { calls, rpc } = fakeRpc()
        let clock = 0
        const scheduled: { run: () => void; ms: number }[] = []
        const reload = createReloader(rpc, 0, { now: () => clock, schedule: (run, ms) => scheduled.push({ run, ms }) })
        await reload(['uac'])
        clock += 10_000
        await reload(['uac', 'domain'])
        await reload(['uac'])
        expect(calls.map((call) => call.method)).toEqual(['uac.reg_reload', 'domain.reload'])
        expect(scheduled.map((item) => item.ms)).toEqual([21_000])
        clock += 21_000
        scheduled[0]?.run()
        await Bun.sleep(5)
        expect(calls.map((call) => call.method)).toEqual(['uac.reg_reload', 'domain.reload', 'uac.reg_reload'])
    })

    test('lote novo só começa depois que o anterior terminou', async () => {
        const events: string[] = []
        let release: () => void = () => {}
        const reload = createReloader(async (method) => {
            events.push(`start:${method}`)
            if (method === 'domain.reload') await new Promise<void>((resolve) => (release = resolve))
            events.push(`end:${method}`)
        }, 0)
        const first = reload(['domain'])
        await Bun.sleep(5)
        const second = reload(['dialplan'])
        await Bun.sleep(5)
        expect(events).toEqual(['start:domain.reload'])
        release()
        await Promise.all([first, second])
        expect(events).toEqual([
            'start:domain.reload',
            'end:domain.reload',
            'start:dialplan.reload',
            'end:dialplan.reload',
        ])
    })

    test('fullReload pede todos os alvos', async () => {
        const { calls, rpc } = fakeRpc()
        await fullReload(createReloader(rpc, 0))
        expect(new Set(calls.map((call) => call.method))).toEqual(
            new Set([
                'domain.reload',
                'permissions.addressReload',
                'htable.reload',
                'dialplan.reload',
                'drouting.reload',
                'dispatcher.reload',
                'uac.reg_reload',
            ]),
        )
    })
})

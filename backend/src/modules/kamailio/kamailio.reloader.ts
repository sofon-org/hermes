// Agrupa pedidos de reload numa janela (debounce) e chama o RPC uma vez por alvo. Dez escritas seguidas viram um reload.
// Todos os pedidos da janela esperam o mesmo resultado: se o RPC falha, todos falham (o consumidor devolve à fila).
// Um lote só começa depois que o anterior terminou. Comando com intervalo mínimo (uac) chamado cedo demais não segura o
// lote: é agendado para quando o intervalo vencer.
import { createScopedLogger } from '../../lib/logging/logger'
import { RELOAD_TARGETS, type ReloadTarget, reloadCommands } from './kamailio.targets'

const log = createScopedLogger('kamailio-reload')

type Rpc = (method: string, params?: unknown[]) => Promise<unknown>

export const createReloader = (
    rpc: Rpc,
    debounceMs: number,
    {
        now = Date.now,
        schedule = (run: () => void, ms: number) => {
            setTimeout(run, ms)
        },
    } = {},
) => {
    let pending = new Set<ReloadTarget>()
    let batch: Promise<void> | null = null
    // lotes em fila: o Kamailio recusa um reload enquanto outro do mesmo módulo está em curso ("ongoing reload")
    let running: Promise<unknown> = Promise.resolve()
    const lastRun = new Map<string, number>()
    const deferred = new Set<ReloadTarget>()

    const flush = async (targets: Set<ReloadTarget>) => {
        // ordem fixa: domínio e IPs antes das tabelas que dependem deles
        for (const target of RELOAD_TARGETS) {
            if (!targets.has(target)) continue
            for (const { method, params, minIntervalMs = 0, emptyError } of reloadCommands[target]) {
                const wait = (lastRun.get(method) ?? -Infinity) + minIntervalMs - now()
                if (wait > 0) {
                    defer(target, wait)
                    continue
                }
                try {
                    await rpc(method, params)
                } catch (error) {
                    // nada para carregar (servidor novo, sem tronco com REGISTER) não é falha
                    if (!(emptyError && error instanceof Error && emptyError.test(error.message))) throw error
                }
                lastRun.set(method, now())
            }
        }
        log.info({ event: 'kamailio.reloaded', targets: [...targets] })
    }

    // um agendamento por alvo; falha do reload adiado só loga (o reload completo periódico cobre)
    const defer = (target: ReloadTarget, wait: number) => {
        if (deferred.has(target)) return
        deferred.add(target)
        schedule(() => {
            deferred.delete(target)
            reload([target]).catch((error) =>
                log.warn({ event: 'kamailio.deferred_reload_failed', target, err: error }),
            )
        }, wait)
    }

    const reload = (targets: readonly ReloadTarget[]): Promise<void> => {
        for (const target of targets) pending.add(target)
        batch ??= new Promise<void>((resolve) => setTimeout(resolve, debounceMs)).then(() => {
            const current = pending
            pending = new Set()
            batch = null
            const run = running.then(() => flush(current))
            running = run.catch(() => undefined)
            return run
        })
        return batch
    }
    return reload
}

// Tudo de uma vez: boot do worker e rede de segurança periódica para pedidos perdidos.
export const fullReload = (reload: (targets: readonly ReloadTarget[]) => Promise<void>) => reload(RELOAD_TARGETS)

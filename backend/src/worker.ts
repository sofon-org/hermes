// Processo do worker (separado da API): consome a fila de reload do Kamailio e roda os jobs periódicos (reload completo e
// leitura dos contadores de chamada para o alerta de fraude), a manutenção diária das partições do CDR e a sincronização do
// status dos tenants com o IXC (quando configurado).
// Dev: `bun run worker` (ou junto da API com `bun run dev`). Produção: `bun src/worker.ts`, mesma imagem, segundo serviço.
import { bootDone } from './lib/boot/boot-guard'
import { assertEnv, env } from './lib/env'
import { closeRabbit } from './lib/infra/rabbitmq'
import { logger } from './lib/logging/logger'
import { maintainCdrPartitions } from './modules/cdrs/cdrs.retention'
import { scanCallRates } from './modules/fraud-alerts/fraud-alerts.service'
import { ixcConfigured } from './modules/ixc/ixc.client'
import { syncTenants } from './modules/ixc/ixc.sync'
import { reloader, startReloadConsumer } from './modules/kamailio/kamailio.consumer'
import { fullReload } from './modules/kamailio/kamailio.reloader'

// Rede de segurança: pedido de reload perdido (RabbitMQ fora na hora da escrita) se corrige sozinho neste intervalo.
const FULL_RELOAD_EVERY_MS = 5 * 60_000
const DAILY_MS = 24 * 60 * 60_000

assertEnv()

// Boot falhou (ex: RabbitMQ ainda subindo): sai com erro para o supervisor reiniciar.
const consumer = await startReloadConsumer().catch((error) => {
    logger.error({ event: 'worker.boot_failed', err: error })
    process.exit(1)
})
logger.info({ event: 'worker.started' })
bootDone()

// Um ciclo que nunca derruba o processo: o erro vira log e o próximo ciclo tenta de novo.
const guarded = async (event: string, run: () => Promise<unknown>) => {
    try {
        await run()
    } catch (error) {
        logger.error({ event, err: error })
    }
}

const reloadAll = () => guarded('worker.full_reload_failed', () => fullReload(reloader))

const scanFraud = () => guarded('worker.fraud_scan_failed', scanCallRates)
const cdrPartitions = () => guarded('worker.cdr_partitions_failed', maintainCdrPartitions)
const ixcSync = () => guarded('worker.ixc_sync_failed', syncTenants)

void reloadAll()
void cdrPartitions()
const timers = [
    setInterval(reloadAll, FULL_RELOAD_EVERY_MS),
    setInterval(scanFraud, env.FRAUD_POLL_SECONDS * 1000),
    setInterval(cdrPartitions, DAILY_MS),
]
if (ixcConfigured()) {
    void ixcSync()
    timers.push(setInterval(ixcSync, env.IXC_SYNC_SECONDS * 1000))
} else {
    logger.warn({ event: 'worker.ixc_disabled', reason: 'IXC_BASE_URL ou IXC_TOKEN vazio' })
}

let stopping = false
for (const signal of ['SIGTERM', 'SIGINT'] as const) {
    process.on(signal, async () => {
        logger.info({ event: 'worker.shutdown', signal })
        if (stopping) return
        stopping = true
        for (const timer of timers) clearInterval(timer)
        try {
            await consumer.stop()
        } catch (error) {
            logger.warn({ event: 'worker.stop_failed', err: error })
        }
        await closeRabbit()
        process.exit(0)
    })
}

// Conexão perdida: sai com erro para o orquestrador reiniciar (reconecta e redeclara a topologia).
void consumer.closed.then(() => {
    if (stopping) return
    logger.error({ event: 'worker.channel_closed' })
    process.exit(1)
})

// Consumidor da fila de CDR: valida, junta em lote e grava no Postgres. Ack só depois do INSERT confirmado; se o banco
// estiver fora, a casca devolve a mensagem à fila e o CDR espera lá (é isso que torna a fila durável).

import { parseQueueMessage } from '../../lib/infra/queue'
import { startQueueConsumer } from '../../lib/infra/queue-consumer'
import { createConsumerChannel } from '../../lib/infra/rabbitmq'
import { logger } from '../../lib/logging/logger'
import { createBatcher } from './cdrs.batcher'
import { cdrMessageSchema, insertCdrBatch, toCdrRow } from './cdrs.ingest'
import { assertCdrTopology, CDR_QUEUE } from './cdrs.queue'

const BATCH_MAX = 200
const BATCH_WAIT_MS = 100

export const startCdrConsumer = async () => {
    const channel = await createConsumerChannel()
    await assertCdrTopology(channel)
    // o prefetch precisa caber vários lotes: o ack de cada mensagem espera o flush do seu lote
    await channel.prefetch(BATCH_MAX * 3)
    const batcher = createBatcher({ flush: insertCdrBatch, maxSize: BATCH_MAX, waitMs: BATCH_WAIT_MS })
    return startQueueConsumer({
        channel,
        queues: [CDR_QUEUE],
        failedEvent: 'cdrs.ingest_failed',
        handle: async (msg) => {
            const message = parseQueueMessage(msg.content, cdrMessageSchema, CDR_QUEUE)
            if (!message) {
                // sem conserto por repetição: confirma para não travar a fila, e o log guarda o motivo
                logger.error({ event: 'cdrs.message_discarded', queue: CDR_QUEUE })
                return
            }
            await batcher.add(toCdrRow(message))
        },
    })
}

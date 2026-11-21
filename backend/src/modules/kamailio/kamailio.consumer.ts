// Consumidor da fila de reload: valida a mensagem e entrega ao reloader. Falha no RPC lança, e a casca devolve a
// mensagem à fila depois de uma pausa (o Kamailio pode estar reiniciando).
import { z } from 'zod'
import { env } from '../../lib/env'
import { parseQueueMessage } from '../../lib/infra/queue'
import { startQueueConsumer } from '../../lib/infra/queue-consumer'
import { createConsumerChannel } from '../../lib/infra/rabbitmq'
import { createReloader } from './kamailio.reloader'
import { callRpc } from './kamailio.rpc'
import { RELOAD_TARGETS } from './kamailio.targets'
import { assertReloadTopology, RELOAD_QUEUE } from './kamailio.topology'

const messageSchema = z.object({ targets: z.array(z.enum(RELOAD_TARGETS)).min(1) })

export const reloader = createReloader(callRpc, env.KAMAILIO_RELOAD_DEBOUNCE_MS)

export const startReloadConsumer = async () => {
    const channel = await createConsumerChannel()
    await assertReloadTopology(channel)
    // várias mensagens em curso ao mesmo tempo, para caberem na mesma janela do debounce
    await channel.prefetch(50)
    return startQueueConsumer({
        channel,
        queues: [RELOAD_QUEUE],
        failedEvent: 'kamailio.reload_failed',
        handle: async (msg) => {
            const message = parseQueueMessage(msg.content, messageSchema, RELOAD_QUEUE)
            // mensagem inválida não tem conserto: confirma e segue (o reload periódico cobre)
            if (message) await reloader(message.targets)
        },
    })
}

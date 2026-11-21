// Topologia da fila de reload: exchange `hermes`, routing key `kamailio.reload`, uma fila durável.

import { EXCHANGE } from '../../lib/infra/queue'
import type { ConsumerChannel } from '../../lib/infra/queue-consumer'

export const RELOAD_QUEUE = 'kamailio-reload'
export const RELOAD_ROUTING_KEY = 'kamailio.reload'

export const assertReloadTopology = async (
    channel: Pick<ConsumerChannel, 'assertExchange' | 'assertQueue' | 'bindQueue'>,
) => {
    await channel.assertExchange(EXCHANGE, 'topic', { durable: true })
    await channel.assertQueue(RELOAD_QUEUE, { durable: true })
    await channel.bindQueue(RELOAD_QUEUE, EXCHANGE, RELOAD_ROUTING_KEY)
}

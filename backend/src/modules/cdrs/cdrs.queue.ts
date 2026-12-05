// Fila durável de CDR (ADR-0015): o Kamailio publica cada CDR em `cdr.insert` no exchange `hermes` e o worker grava em lote.

import { EXCHANGE } from '../../lib/infra/queue'
import type { ConsumerChannel } from '../../lib/infra/queue-consumer'

export const CDR_QUEUE = 'cdr-insert'
export const CDR_ROUTING_KEY = 'cdr.insert'

// O Kamailio publica sem confirmação: sem fila ligada ao exchange a mensagem some em silêncio. Por isso o worker declara
// a topologia no boot e ela é idempotente.
export const assertCdrTopology = async (
    channel: Pick<ConsumerChannel, 'assertExchange' | 'assertQueue' | 'bindQueue'>,
) => {
    await channel.assertExchange(EXCHANGE, 'topic', { durable: true })
    await channel.assertQueue(CDR_QUEUE, { durable: true })
    await channel.bindQueue(CDR_QUEUE, EXCHANGE, CDR_ROUTING_KEY)
}

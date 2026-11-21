// Casca comum dos consumidores de fila: liga o handler às filas, controla as mensagens em curso, faz ack só depois de o
// handler terminar e, se ele falhar (broker, banco ou Redis fora), devolve a mensagem à fila depois de uma pausa, sem laço
// quente. A regra de cada fila fica no handler de quem chama; aqui só o encanamento.
import type { Channel, ConsumeMessage } from 'amqplib'
import { logger } from '../logging/logger'

export type ConsumerChannel = Pick<
    Channel,
    'assertExchange' | 'assertQueue' | 'bindQueue' | 'prefetch' | 'consume' | 'ack' | 'nack' | 'cancel' | 'close' | 'on'
>

export const REQUEUE_DELAY_MS = 5_000

export const sleep = (ms: number) =>
    ms > 0 ? new Promise<void>((resolve) => setTimeout(resolve, ms)) : Promise.resolve()

export const startQueueConsumer = async (options: {
    channel: ConsumerChannel
    queues: readonly string[]
    handle: (msg: ConsumeMessage) => Promise<void>
    // evento de log da falha inesperada do handler
    failedEvent: string
    requeueDelayMs?: number
}) => {
    const { channel, queues, handle, failedEvent } = options
    const inFlight = new Set<Promise<void>>()

    const settle = async (msg: ConsumeMessage) => {
        try {
            await handle(msg)
            channel.ack(msg)
        } catch (error) {
            logger.error({ event: failedEvent, err: error })
            await sleep(options.requeueDelayMs ?? REQUEUE_DELAY_MS)
            channel.nack(msg, false, true)
        }
    }

    const tags: string[] = []
    for (const queue of queues) {
        const { consumerTag } = await channel.consume(queue, (msg: ConsumeMessage | null) => {
            if (!msg) return // consumidor cancelado pelo broker
            const work = settle(msg).finally(() => inFlight.delete(work))
            inFlight.add(work)
        })
        tags.push(consumerTag)
    }

    // resolve quando o canal fecha (broker caiu ou conexão perdida): o worker sai e o orquestrador o reinicia
    const closed = new Promise<void>((resolve) => channel.on('close', () => resolve()))

    return {
        closed,
        // para de receber, espera as mensagens em curso terminarem (com ack ou nack) e só então fecha o canal
        stop: async () => {
            for (const tag of tags) await channel.cancel(tag)
            await Promise.allSettled([...inFlight])
            await channel.close()
        },
    }
}

// Peças comuns das filas do RabbitMQ: o exchange principal e a publicação com confirmação. Cada fila declara a própria
// topologia no seu módulo e usa isto, sem um módulo depender do outro.
import type { ConfirmChannel } from 'amqplib'
import type { z } from 'zod'
import { logger } from '../logging/logger'

export const EXCHANGE = 'hermes'

export type PublishChannel = Pick<ConfirmChannel, 'publish'>

// Publica num exchange qualquer e espera a confirmação do broker. Mensagem persistente (sobrevive a reinício do broker).
export const publishConfirmedTo = (
    channel: PublishChannel,
    exchange: string,
    routingKey: string,
    body: unknown,
    headers: Record<string, string> = {},
    timestamp?: number,
) =>
    new Promise<void>((resolve, reject) => {
        channel.publish(
            exchange,
            routingKey,
            Buffer.from(JSON.stringify(body)),
            { persistent: true, contentType: 'application/json', headers, ...(timestamp ? { timestamp } : {}) },
            (error) => (error ? reject(error) : resolve()),
        )
    })

// Mesma coisa no exchange principal `hermes`.
export const publishConfirmed = (
    channel: PublishChannel,
    routingKey: string,
    body: unknown,
    headers: Record<string, string> = {},
    timestamp?: number,
) => publishConfirmedTo(channel, EXCHANGE, routingKey, body, headers, timestamp)

// Lê o corpo de uma mensagem da fila: JSON válido e no formato do schema, senão `null` (quem chama manda para a fila morta).
// O motivo (JSON quebrado ou campos inválidos) sai no log, sem o corpo, que pode ter dado de atendimento.
export const parseQueueMessage = <S extends z.ZodType>(
    content: Buffer,
    schema: S,
    queue: string,
): z.output<S> | null => {
    let json: unknown
    try {
        json = JSON.parse(content.toString('utf8'))
    } catch (error) {
        logger.warn({ event: 'queue.message_invalid', queue, reason: 'json', err: error })
        return null
    }
    const parsed = schema.safeParse(json)
    if (parsed.success) return parsed.data
    logger.warn({
        event: 'queue.message_invalid',
        queue,
        reason: 'schema',
        issues: parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`),
    })
    return null
}

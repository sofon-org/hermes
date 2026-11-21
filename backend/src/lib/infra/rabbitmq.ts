// Conexão com o RabbitMQ (amqplib). Uma conexão por processo, aberta sob demanda, e um canal de publicação com confirmação
// (publisher confirms) reaproveitado. Se a conexão cai, o próximo uso reconecta. Os consumidores pedem o próprio canal.
// Quem usa a fila recebe o canal por parâmetro (ver modules/finalize), então a lógica fica testável sem broker.
import amqp, { type ChannelModel, type ConfirmChannel, type GetMessage } from 'amqplib'
import { env } from '../env'
import { AppError } from '../errors'
import { logFailure } from '../logging/log-failure'
import { logger } from '../logging/logger'

// Fechar canal ou conexão é melhor esforço (o broker pode já ter derrubado o outro lado), mas a falha fica no log.
const closeQuietly = (closable: { close: () => Promise<unknown> } | undefined, what: string) =>
    closable?.close().catch((err) => logFailure('rabbitmq.close_failed', err, { what }))

let connection: Promise<ChannelModel> | null = null
let publishChannel: Promise<ConfirmChannel> | null = null
// Conexão viva atual: o close de uma conexão já substituída não pode zerar o estado da nova.
let live: ChannelModel | null = null

const open = async () => {
    const url = env.RABBITMQ_URL
    if (!url) throw new AppError('Fila de mensagens não configurada (RABBITMQ_URL)', 503)
    // timeout: sem ele, broker subindo (porta aberta, handshake mudo) pendura o connect para sempre e o worker nunca sai nem consome
    const conn = await amqp.connect(url, { timeout: 10_000 })
    conn.on('error', (err) => logger.error({ event: 'rabbitmq.connection_error', err }))
    conn.on('close', () => {
        logger.warn({ event: 'rabbitmq.connection_closed' })
        if (live !== conn) return
        live = null
        connection = null
        publishChannel = null
    })
    live = conn
    return conn
}

export const getConnection = () => {
    connection ??= open().catch((error) => {
        connection = null
        throw error
    })
    return connection
}

export const getPublishChannel = () => {
    publishChannel ??= getConnection()
        .then(async (conn) => {
            const channel = await conn.createConfirmChannel()
            channel.on('error', (err) => logger.error({ event: 'rabbitmq.channel_error', err }))
            channel.on('close', () => {
                publishChannel = null
            })
            return channel
        })
        .catch((error) => {
            publishChannel = null
            throw error
        })
    return publishChannel
}

// Canal próprio para consumir (prefetch e ack são por canal).
export const createConsumerChannel = async () => (await getConnection()).createChannel()

// Quantas mensagens e consumidores a fila tem agora (monitoramento). Canal descartável por consulta, porque checkQueue de
// fila inexistente fecha o canal. Devolve null se a fila não existe ou o broker falhou (quem chama decide o que isso quer dizer).
export const getQueueInfo = async (name: string) => {
    // a conexão também entra no try: broker fora do ar rejeita aqui e vira null, como o contrato diz
    let channel: Awaited<ReturnType<Awaited<ReturnType<typeof getConnection>>['createChannel']>> | undefined
    try {
        channel = await (await getConnection()).createChannel()
        const { messageCount, consumerCount } = await channel.checkQueue(name)
        return { messages: messageCount, consumers: consumerCount }
    } catch {
        return null
    } finally {
        await closeQuietly(channel, 'channel')
    }
}

// Esvazia a fila e devolve quantas mensagens saíram. Usado só na fila morta, depois que o admin resolveu o que tinha nela.
export const purgeQueue = async (name: string) => {
    const channel = await (await getConnection()).createChannel()
    try {
        return (await channel.purgeQueue(name)).messageCount
    } finally {
        await closeQuietly(channel, 'channel')
    }
}

// Tira mensagens de uma fila (até `max`) e entrega cada uma a `handle`: true confirma (ack), false devolve à fila (nack).
// As devolvidas só voltam no fim do laço, senão o próximo `get` as entregaria de novo. Se `handle` lança, a mensagem em curso
// e as já devolvidas voltam à fila e o erro sobe. Usado para reenviar a fila morta: quem chama decide o que fazer com cada uma.
export const drainQueue = async (name: string, max: number, handle: (content: Buffer) => Promise<boolean>) => {
    const channel = await (await getConnection()).createChannel()
    const kept: GetMessage[] = []
    let drained = 0
    try {
        for (let index = 0; index < max; index++) {
            const message = await channel.get(name, { noAck: false })
            if (!message) break
            let handled: boolean
            try {
                handled = await handle(message.content)
            } catch (error) {
                channel.nack(message, false, true)
                throw error
            }
            if (handled) {
                channel.ack(message)
                drained++
            } else {
                kept.push(message)
            }
        }
    } finally {
        for (const message of kept) channel.nack(message, false, true)
        await closeQuietly(channel, 'channel')
    }
    return { drained, kept: kept.length }
}

export const closeRabbit = async () => {
    const current = connection
    connection = null
    publishChannel = null
    if (current) await closeQuietly(await current, 'connection')
}

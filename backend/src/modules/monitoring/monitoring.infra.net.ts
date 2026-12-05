// Tráfego de rede: mídia (RTP) pelo protocolo de controle do RTPengine e placas de rede do host por /proc/net/dev.
// O RTPengine só informa o que retransmitiu (cada pacote entra e sai uma vez, então rx e tx de mídia são iguais); o rx e o tx
// reais da placa só existem no Linux do servidor, no Mac de dev o /proc não existe e o campo vem nulo.
import dgram from 'node:dgram'
import { readFile } from 'node:fs/promises'
import { env } from '../../lib/env'

type Bencode = number | string | Bencode[] | { [key: string]: Bencode }

// Decoder mínimo de bencode (só o que o RTPengine devolve: inteiro, string, lista e dicionário).
export const decodeBencode = (input: string): Bencode => {
    let pos = 0
    const read = (): Bencode => {
        const char = input[pos]
        if (char === 'i') {
            const end = input.indexOf('e', pos)
            const value = Number(input.slice(pos + 1, end))
            pos = end + 1
            return value
        }
        if (char === 'l' || char === 'd') {
            pos++
            const items: Bencode[] = []
            while (input[pos] !== 'e') {
                if (pos >= input.length) throw new Error('bencode truncado')
                items.push(read())
            }
            pos++
            if (char === 'l') return items
            const dict: { [key: string]: Bencode } = {}
            for (let i = 0; i + 1 < items.length; i += 2) dict[String(items[i])] = items[i + 1] as Bencode
            return dict
        }
        const colon = input.indexOf(':', pos)
        const length = Number(input.slice(pos, colon))
        if (!Number.isInteger(length) || colon < 0) throw new Error('bencode inválido')
        const value = input.slice(colon + 1, colon + 1 + length)
        pos = colon + 1 + length
        return value
    }
    return read()
}

const asNumber = (value: unknown) => {
    const number = Number(value)
    return Number.isFinite(number) ? number : null
}
const asRecord = (value: unknown): Record<string, unknown> =>
    typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : {}

// Resposta do comando `statistics` do RTPengine: taxas atuais e totais desde o boot.
export const parseRtpengineStats = (response: Bencode) => {
    const root = asRecord(asRecord(response).statistics)
    const current = asRecord(root.currentstatistics)
    const total = asRecord(root.totalstatistics)
    return {
        sessions: asNumber(current.sessionsown),
        bytesPerSecond: asNumber(current.byterate),
        packetsPerSecond: asNumber(current.packetrate),
        errorsPerSecond: asNumber(current.errorrate),
        relayedBytes: asNumber(total.relayedbytes),
        relayedPackets: asNumber(total.relayedpackets),
        packetErrors: asNumber(total.relayedpacketerrors),
        packetsLost: asNumber(total.packets_lost),
    }
}

const NG_TIMEOUT_MS = 2000

// Um datagrama de ida (`<cookie> d7:command10:statisticse`) e um de volta (`<cookie> <bencode>`).
export const queryRtpengineStats = (address = env.RTPENGINE_NG_ADDR): Promise<ReturnType<typeof parseRtpengineStats>> =>
    new Promise((resolve, reject) => {
        const [host = '127.0.0.1', port = '22222'] = address.split(':')
        const cookie = Math.random().toString(36).slice(2, 10)
        const socket = dgram.createSocket('udp4')
        const finish = (fn: () => void) => {
            clearTimeout(timer)
            socket.close()
            fn()
        }
        const timer = setTimeout(() => finish(() => reject(new Error('timeout'))), NG_TIMEOUT_MS)
        socket.on('error', (error) => finish(() => reject(error)))
        socket.on('message', (message) => {
            const text = message.toString('latin1')
            if (!text.startsWith(`${cookie} `)) return
            finish(() => {
                try {
                    resolve(parseRtpengineStats(decodeBencode(text.slice(cookie.length + 1))))
                } catch (error) {
                    reject(error)
                }
            })
        })
        socket.send(`${cookie} d7:command10:statisticse`, Number(port), host, (error) => {
            if (error) finish(() => reject(error))
        })
    })

// /proc/net/dev: soma de recebido e enviado das placas reais (sem loopback, bridges e interfaces virtuais do Docker).
const VIRTUAL_IFACE = /^(lo|docker\d*|br-.*|veth.*|virbr.*)$/

export const parseNetDev = (content: string) => {
    let rx = 0
    let tx = 0
    let found = false
    for (const line of content.split('\n').slice(2)) {
        const [name, rest] = line.split(':')
        if (!name || !rest || VIRTUAL_IFACE.test(name.trim())) continue
        const fields = rest.trim().split(/\s+/).map(Number)
        const rxBytes = fields[0]
        const txBytes = fields[8]
        if (rxBytes === undefined || txBytes === undefined || Number.isNaN(rxBytes) || Number.isNaN(txBytes)) continue
        rx += rxBytes
        tx += txBytes
        found = true
    }
    return found ? { rxBytes: rx, txBytes: tx } : null
}

export const readHostNetwork = async () => {
    try {
        return parseNetDev(await readFile('/proc/net/dev', 'utf8'))
    } catch {
        return null
    }
}

// Taxa por segundo entre duas leituras seguidas de um contador (guardada em memória no processo da API).
export const createRateTracker = () => {
    let last: { at: number; values: number[] } | null = null
    return (values: number[], now = Date.now()): number[] | null => {
        const previous = last
        last = { at: now, values }
        if (!previous || now <= previous.at || values.some((value, i) => value < (previous.values[i] ?? 0))) return null
        const seconds = (now - previous.at) / 1000
        return values.map((value, i) => Math.round(((value - (previous.values[i] ?? 0)) / seconds) * 10) / 10)
    }
}

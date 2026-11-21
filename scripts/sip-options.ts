// Sonda SIP: manda um OPTIONS por UDP e imprime a primeira linha da resposta. Uso: bun scripts/sip-options.ts [host] [porta]
import { createSocket } from 'node:dgram'

const host = process.argv[2] ?? '127.0.0.1'
const port = Number(process.argv[3] ?? 5060)
const socket = createSocket('udp4')

socket.bind(0, () => {
    const local = socket.address().port
    const tag = crypto.randomUUID().slice(0, 8)
    const message = [
        `OPTIONS sip:${host}:${port} SIP/2.0`,
        `Via: SIP/2.0/UDP 127.0.0.1:${local};branch=z9hG4bK${tag};rport`,
        'Max-Forwards: 70',
        `From: <sip:probe@hermes.local>;tag=${tag}`,
        `To: <sip:${host}:${port}>`,
        `Call-ID: ${crypto.randomUUID()}`,
        'CSeq: 1 OPTIONS',
        `Contact: <sip:probe@127.0.0.1:${local}>`,
        'Content-Length: 0',
        '',
        '',
    ].join('\r\n')
    socket.send(message, port, host)
})

const timer = setTimeout(() => {
    console.error('✖ sem resposta em 3 s')
    process.exit(1)
}, 3000)

socket.on('message', (reply) => {
    clearTimeout(timer)
    const status = reply.toString().split('\r\n')[0]
    console.log(status)
    socket.close()
    process.exit(status?.includes(' 200 ') ? 0 : 1)
})

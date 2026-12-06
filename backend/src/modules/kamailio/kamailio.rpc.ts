// Cliente JSON-RPC do Kamailio (xhttp na porta 5071, token no header X-Hermes-Token). Nunca exposto fora da rede interna.
import { env } from '../../lib/env'
import { AppError } from '../../lib/errors'
import { createScopedLogger } from '../../lib/logging/logger'

const log = createScopedLogger('kamailio-rpc')
const RPC_TIMEOUT_MS = 5000

type RpcResponse = { result?: unknown; error?: { code: number; message: string } }

let nextId = 1

export const callRpc = async (method: string, params: unknown[] = []): Promise<unknown> => {
    let response: Response
    try {
        response = await fetch(env.KAMAILIO_RPC_URL, {
            method: 'POST',
            headers: { 'content-type': 'application/json', 'x-hermes-token': env.KAMAILIO_RPC_TOKEN },
            body: JSON.stringify({ jsonrpc: '2.0', method, params, id: nextId++ }),
            signal: AbortSignal.timeout(RPC_TIMEOUT_MS),
        })
    } catch (error) {
        throw new AppError('kamailio.unavailable', 502, { cause: error })
    }
    // erro de JSON-RPC vem com HTTP 500 e o motivo no corpo: lê o corpo antes de olhar o status
    const body = (await response.json().catch(() => ({}))) as RpcResponse
    if (!response.ok && !body.error)
        throw new AppError('kamailio.rpc_rejected', 502, { params: { status: response.status } })
    if (body.error) {
        log.warn({ event: 'kamailio.rpc_error', method, code: body.error.code, reason: body.error.message })
        throw new AppError('kamailio.rpc_error', 502, { params: { detail: body.error.message } })
    }
    return body.result
}

// Cliente mínimo do IXC: lê um contrato (cliente_contrato) pelo id. Mesmo protocolo do crm-callcenter: POST com
// `ixcsoft: listar`, Basic com o token "id:token". O token nunca vai para log nem para erro.
import { z } from 'zod'
import { env } from '../../lib/env'
import { createScopedLogger } from '../../lib/logging/logger'
import type { IxcContract } from './ixc.status'

const log = createScopedLogger('ixc')
const TIMEOUT_MS = 15_000

const text = (value: unknown) => (typeof value === 'string' || typeof value === 'number' ? String(value).trim() : '')

const responseSchema = z.looseObject({
    registros: z
        .array(
            z.looseObject({ id: z.union([z.string(), z.number()]), status: z.unknown(), status_internet: z.unknown() }),
        )
        .nullish(),
})

export const ixcConfigured = () => Boolean(env.IXC_BASE_URL && env.IXC_TOKEN)

// null quando o contrato não existe ou o IXC não respondeu direito: quem chama não muda nada nesse caso.
export const fetchContract = async (contractId: number): Promise<IxcContract | null> => {
    const base = env.IXC_BASE_URL
    const token = env.IXC_TOKEN
    if (!base || !token) return null
    try {
        const response = await fetch(
            new URL('webservice/v1/cliente_contrato', base.endsWith('/') ? base : `${base}/`),
            {
                method: 'POST',
                headers: {
                    authorization: `Basic ${Buffer.from(token).toString('base64')}`,
                    'content-type': 'application/json',
                    ixcsoft: 'listar',
                },
                body: JSON.stringify({
                    qtype: 'cliente_contrato.id',
                    query: String(contractId),
                    oper: '=',
                    page: '1',
                    rp: '1',
                }),
                signal: AbortSignal.timeout(TIMEOUT_MS),
            },
        )
        if (!response.ok) {
            log.warn({ event: 'ixc.http_error', contractId, status: response.status })
            return null
        }
        const parsed = responseSchema.safeParse(await response.json())
        const row = parsed.success
            ? parsed.data.registros?.find((item) => text(item.id) === String(contractId))
            : undefined
        if (!row) {
            log.warn({ event: 'ixc.contract_not_found', contractId })
            return null
        }
        return { status: text(row.status), internetStatus: text(row.status_internet) }
    } catch (error) {
        log.warn({ event: 'ixc.request_failed', contractId, reason: error instanceof Error ? error.name : 'erro' })
        return null
    }
}

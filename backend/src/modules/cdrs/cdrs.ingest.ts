// Leitura e gravação em lote do CDR que vem da fila. O Kamailio manda tudo como texto (campo vazio = sem valor) e os
// tempos em segundos desde 1970; aqui vira linha da tabela cdrs. Sem I/O fora do `insertCdrBatch`, para testar sem broker.
import { z } from 'zod'
import { db } from '../../db/client'
import { cdrBlockReasons, cdrDirections, cdrs } from '../../db/external/cdrs'

const optionalText = z
    .string()
    .optional()
    .transform((value) => (value ? value : null))
const optionalSeconds = z
    .string()
    .optional()
    .transform((value) => (value ? Number(value) : null))
    .pipe(z.number().finite().nullable())
const seconds = z.coerce.number().finite()

export const cdrMessageSchema = z.object({
    callId: z.string().min(1),
    direction: z.enum(cdrDirections),
    tenantId: optionalText,
    sipAccountId: optionalText,
    trunkId: optionalText,
    did: optionalText,
    src: optionalText,
    dst: optionalText,
    startedAt: seconds,
    answeredAt: optionalSeconds,
    endedAt: seconds,
    sipCode: z.coerce.number().int(),
    q850Cause: z
        .string()
        .optional()
        .transform((value) => (value ? Number(value) : null))
        .pipe(z.number().int().nullable()),
    rejectIp: optionalText,
    // vazio (chamada não recusada por regra do Hermes) vira null
    blockReason: z
        .string()
        .optional()
        .transform((value) => (value ? value : null))
        .pipe(z.enum(cdrBlockReasons).nullable()),
})

export type CdrMessage = z.output<typeof cdrMessageSchema>

const toDate = (value: number) => new Date(Math.round(value * 1000))

export const toCdrRow = (message: CdrMessage) => ({
    callId: message.callId,
    direction: message.direction,
    tenantId: message.tenantId,
    sipAccountId: message.sipAccountId,
    trunkId: message.trunkId,
    did: message.did,
    src: message.src,
    dst: message.dst,
    startedAt: toDate(message.startedAt),
    answeredAt: message.answeredAt === null ? null : toDate(message.answeredAt),
    endedAt: toDate(message.endedAt),
    // atendida: segundos entre o atendimento e o fim (arredondado, como o INSERT direto do Kamailio); senão zero
    duration: message.answeredAt === null ? 0 : Math.max(0, Math.round(message.endedAt - message.answeredAt)),
    sipCode: message.sipCode,
    q850Cause: message.q850Cause,
    rejectIp: message.rejectIp,
    blockReason: message.blockReason,
})

export type CdrRow = ReturnType<typeof toCdrRow>

// Idempotente: reentrega da mesma chamada cai na chave de cdrs_dedupe_idx e é ignorada.
export const insertCdrBatch = async (rows: CdrRow[]) => {
    if (rows.length === 0) return
    await db.insert(cdrs).values(rows).onConflictDoNothing()
}

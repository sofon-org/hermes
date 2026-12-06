// Exceção genérica de domínio + handler central de erro, chamado no catch de todo controller.

import type { FastifyReply, FastifyRequest } from 'fastify'
import { hasZodFastifySchemaValidationErrors } from 'fastify-type-provider-zod'
import { ZodError } from 'zod'
import { type ErrorCode, type ErrorParams, formatErrorMessage, isErrorCode } from './error-codes'
import { logger } from './logging/logger'

// `code` estável vai na resposta e o painel traduz; `message` sai em inglês do catálogo (ver error-codes.ts).
export class AppError extends Error {
    public readonly params?: ErrorParams

    constructor(
        public readonly code: ErrorCode,
        public statusCode = 400,
        // `cause`: erro original de quem foi embrulhado (rede, storage, ERP), só vai para o log, nunca para a resposta.
        options?: ErrorOptions & { params?: ErrorParams },
    ) {
        super(formatErrorMessage(code, options?.params), options)
        this.params = options?.params
    }
}

// Parâmetros que o Zod expõe por issue e que o painel usa para montar a frase (mínimo, máximo, formato esperado).
const ZOD_PARAM_KEYS = ['minimum', 'maximum', 'expected', 'format', 'origin', 'values'] as const

const toValidationError = (issue: { path: PropertyKey[] | string; code: string; message: string }) => {
    const path = Array.isArray(issue.path) ? issue.path.map(String).join('.') : String(issue.path)
    const params: ErrorParams = {}
    // `.refine(fn, { message, params })` põe os parâmetros do schema em `issue.params`
    Object.assign(params, (issue as { params?: ErrorParams }).params)
    for (const key of ZOD_PARAM_KEYS) {
        const value = (issue as Record<string, unknown>)[key]
        if (typeof value === 'string' || typeof value === 'number') params[key] = value
        else if (typeof value === 'bigint') params[key] = Number(value)
        else if (Array.isArray(value)) params[key] = value.join(', ')
    }
    // mensagem customizada do schema é um código do catálogo; as padrão do Zod viram `zod.<issue.code>`
    if (isErrorCode(issue.message)) {
        return { path, code: issue.message, message: formatErrorMessage(issue.message, params), params }
    }
    return { path, code: `zod.${issue.code}`, message: issue.message, params }
}

const isFastifyClientError = (error: unknown): error is { statusCode: number; message: string } => {
    const { code, statusCode } = (error ?? {}) as { code?: unknown; statusCode?: unknown }
    return typeof code === 'string' && code.startsWith('FST_') && typeof statusCode === 'number' && statusCode < 500
}

export function handleError(reply: FastifyReply, error: unknown, req: FastifyRequest) {
    // reqId só vai no header, não duplica no body (client já correlaciona pelo x-request-id).
    reply.header('x-request-id', req.id)

    if (error instanceof ZodError) {
        // path do Zod é lista, o contrato de erro é string (senão a resposta 400 falha na serialização e vira 500)
        return reply.code(400).send({
            success: false,
            code: 'validation.failed',
            message: formatErrorMessage('validation.failed'),
            errors: error.issues.map(toValidationError),
        })
    }

    if (hasZodFastifySchemaValidationErrors(error)) {
        return reply.code(400).send({
            success: false,
            code: 'validation.failed',
            message: formatErrorMessage('validation.failed'),
            errors: error.validation.map((issue) => {
                const zodIssue = (issue.params as { issue?: Parameters<typeof toValidationError>[0] } | undefined)
                    ?.issue
                return zodIssue
                    ? toValidationError({
                          ...zodIssue,
                          path: issue.instancePath.replace(/^\//, '').replace(/\//g, '.'),
                      })
                    : { path: issue.instancePath, code: 'zod.invalid', message: issue.message ?? 'Invalid value' }
            }),
        })
    }

    if (error instanceof AppError) {
        return reply.code(error.statusCode).send({
            success: false,
            code: error.code,
            message: error.message,
            ...(error.params && { params: error.params }),
        })
    }

    // erro de cliente do próprio Fastify (corpo vazio ou malformado, content-type não suportado): 4xx, não 500
    if (isFastifyClientError(error)) {
        return reply.code(error.statusCode).send({ success: false, code: 'http.bad_request', message: error.message })
    }

    logger.error({ event: 'request.unhandled_error', reqId: req.id, err: error })
    return reply
        .code(500)
        .send({ success: false, code: 'server.internal', message: formatErrorMessage('server.internal') })
}

// Envolve um handler de controller: qualquer erro lançado (validação, regra de negócio, ERP) vira a resposta padrão por
// handleError. O handler só faz parse, chama o service e responde, sem repetir o try/catch.
export const withErrorHandling =
    (handler: (req: FastifyRequest, reply: FastifyReply) => Promise<unknown>) =>
    async (req: FastifyRequest, reply: FastifyReply) => {
        try {
            return await handler(req, reply)
        } catch (error) {
            return handleError(reply, error, req)
        }
    }

// Código SQLSTATE do Postgres (ex: 23505 unique, 23503 FK) de um erro do driver, mesmo embrulhado pelo Drizzle em `cause`.
// O Bun.SQL põe o código em `errno`, outros drivers em `code`.
export const getPgErrorCode = (error: unknown): string | undefined => {
    let current = error
    for (let depth = 0; depth < 3 && current && typeof current === 'object'; depth++) {
        const { errno, code, cause } = current as Record<string, unknown>
        for (const candidate of [errno, code]) {
            if (typeof candidate === 'string' && /^[0-9A-Z]{5}$/.test(candidate) && /\d/.test(candidate)) {
                return candidate
            }
        }
        current = cause
    }
    return undefined
}

// Apagar linha ainda referenciada. FK `ON DELETE RESTRICT` responde 23001 (restrict_violation), `NO ACTION` responde
// Em `catch` de insert/update com índice único: violação (23505) vira 409 com a mensagem do recurso, o resto sobe como veio.
export function rethrowUniqueConflict(error: unknown, code: ErrorCode): never {
    if (getPgErrorCode(error) === '23505') throw new AppError(code, 409)
    throw error
}

// 23503: os deletes que viram 409 "inative em vez de apagar" aceitam os dois.
export const isReferencedRowError = (error: unknown) => {
    const code = getPgErrorCode(error)
    return code === '23001' || code === '23503'
}

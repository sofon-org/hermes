// Exceção genérica de domínio + handler central de erro, chamado no catch de todo controller.

import type { FastifyReply, FastifyRequest } from 'fastify'
import { hasZodFastifySchemaValidationErrors } from 'fastify-type-provider-zod'
import { ZodError } from 'zod'
import { logger } from './logging/logger'

export class AppError extends Error {
    constructor(
        message: string,
        public statusCode = 400,
        // erro original de quem foi embrulhado (rede, storage, ERP): só vai para o log, nunca para a resposta.
        options?: ErrorOptions,
    ) {
        super(message, options)
    }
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
        const errors = error.issues.map((issue) => ({ path: issue.path.join('.'), message: issue.message }))
        return reply.code(400).send({ success: false, message: 'Erro de validação', errors })
    }

    if (hasZodFastifySchemaValidationErrors(error)) {
        return reply.code(400).send({
            success: false,
            message: 'Erro de validação',
            errors: error.validation.map((issue) => ({ path: issue.instancePath, message: issue.message })),
        })
    }

    if (error instanceof AppError) {
        return reply.code(error.statusCode).send({ success: false, message: error.message })
    }

    // erro de cliente do próprio Fastify (corpo vazio ou malformado, content-type não suportado): 4xx, não 500
    if (isFastifyClientError(error)) {
        return reply.code(error.statusCode).send({ success: false, message: error.message })
    }

    logger.error({ event: 'request.unhandled_error', reqId: req.id, err: error })
    return reply.code(500).send({ success: false, message: 'Erro interno do servidor' })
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
export function rethrowUniqueConflict(error: unknown, message: string): never {
    if (getPgErrorCode(error) === '23505') throw new AppError(message, 409)
    throw error
}

// 23503: os deletes que viram 409 "inative em vez de apagar" aceitam os dois.
export const isReferencedRowError = (error: unknown) => {
    const code = getPgErrorCode(error)
    return code === '23001' || code === '23503'
}

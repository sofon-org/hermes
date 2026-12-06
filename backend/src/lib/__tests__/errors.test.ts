import { describe, expect, test } from 'bun:test'
import { z } from 'zod'
import { ERROR_MESSAGES, formatErrorMessage } from '../error-codes'
import { AppError, handleError } from '../errors'

const fakeReply = () => {
    const sent: { status?: number; body?: unknown } = {}
    const reply = {
        header: () => reply,
        code: (status: number) => {
            sent.status = status
            return reply
        },
        send: (body: unknown) => {
            sent.body = body
            return reply
        },
    }
    return { reply, sent }
}
const req = { id: 'r1' }

describe('handleError', () => {
    test('AppError responde código estável, mensagem em inglês e params', () => {
        const { reply, sent } = fakeReply()
        // biome-ignore lint/suspicious/noExplicitAny: doubles mínimos de reply e request
        handleError(reply as any, new AppError('http.rate_limited', 429, { params: { seconds: 7 } }), req as any)
        expect(sent.status).toBe(429)
        expect(sent.body).toEqual({
            success: false,
            code: 'http.rate_limited',
            message: 'Too many requests, try again in 7 seconds',
            params: { seconds: 7 },
        })
    })

    test('Zod: mensagem customizada vira código do catálogo, padrão vira zod.<code> com params', () => {
        const schema = z.object({
            password: z.string().min(12, 'validation.password_min'),
            name: z.string().min(3),
            range: z.number().refine((v) => v > 5, { message: 'validation.range_max_days', params: { days: 31 } }),
        })
        const { reply, sent } = fakeReply()
        // biome-ignore lint/suspicious/noExplicitAny: doubles mínimos de reply e request
        handleError(reply as any, schema.safeParse({ password: 'x', name: 'a', range: 1 }).error, req as any)
        const body = sent.body as { code: string; errors: { path: string; code: string; params: object }[] }
        expect(body.code).toBe('validation.failed')
        expect(body.errors).toEqual([
            expect.objectContaining({
                path: 'password',
                code: 'validation.password_min',
                params: { minimum: 12, origin: 'string' },
            }),
            expect.objectContaining({ path: 'name', code: 'zod.too_small', params: { minimum: 3, origin: 'string' } }),
            expect.objectContaining({ path: 'range', code: 'validation.range_max_days' }),
        ])
    })

    test('erro desconhecido vira 500 genérico sem vazar detalhe', () => {
        const { reply, sent } = fakeReply()
        // biome-ignore lint/suspicious/noExplicitAny: doubles mínimos de reply e request
        handleError(reply as any, new Error('segredo'), req as any)
        expect(sent.status).toBe(500)
        expect(sent.body).toMatchObject({ code: 'server.internal', message: 'Internal server error' })
    })
})

test('todo código do catálogo é minúsculo com ponto e não sobra placeholder sem param', () => {
    for (const code of Object.keys(ERROR_MESSAGES)) expect(code).toMatch(/^[a-z0-9_]+\.[a-z0-9_]+$/)
    expect(formatErrorMessage('http.rate_limited', { seconds: 3 })).toBe('Too many requests, try again in 3 seconds')
})

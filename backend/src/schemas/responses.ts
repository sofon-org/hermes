// Schemas de erro compartilhados, toda rota referencia esses no mapa `response` por status code.
import { z } from 'zod'

// reqId não entra aqui, vai só no header x-request-id (ver handleError em src/lib/errors.ts).
const baseError = z.object({
    success: z.literal(false),
    // código estável para o painel traduzir; `message` é o texto em inglês (ver lib/error-codes.ts)
    code: z.string(),
    message: z.string(),
    params: z.record(z.string(), z.union([z.string(), z.number()])).optional(),
})

export const errors = {
    400: baseError.extend({
        errors: z
            .array(
                z.object({
                    path: z.string(),
                    code: z.string(),
                    message: z.string(),
                    params: z.record(z.string(), z.union([z.string(), z.number()])).optional(),
                }),
            )
            .optional(),
    }),
    401: baseError,
    403: baseError,
    404: baseError,
    409: baseError,
    422: baseError,
    429: baseError,
    500: baseError,
    502: baseError,
}

export const messageResponse = z.object({ success: z.literal(true), message: z.string() })

// Envelope de listagem paginada: { success, message, records, total, limit, page } (ver lib/pagination.ts).
export const paginatedResponse = <T extends z.ZodType>(item: T) =>
    z.object({
        success: z.literal(true),
        message: z.string(),
        records: z.array(item),
        total: z.number(),
        limit: z.number(),
        page: z.number(),
    })

// Limite por página: mesmo teto (100) em toda listagem, só o padrão varia (listas lidas em sequência, como mensagens, usam mais).
export const limitQuery = (defaultLimit = 20) => z.coerce.number().int().min(1).max(100).default(defaultLimit)

// Querystring de paginação comum a todas as listagens.
export const paginationQuery = {
    page: z.coerce.number().int().min(1).max(100000).default(1),
    limit: limitQuery(),
}

// Param de id de recurso (CUID2).
export const idSchema = z.string().min(1).max(64)

// Booleano de querystring: z.coerce.boolean() trata "false" como true, aqui só "true" e "false" valem.
// Aceita também o boolean já convertido: a rota valida a query (o req.query vira o resultado) e o controller valida de novo,
// então o schema precisa ser idempotente, senão a segunda passada falha com 400 mascarado em 500.
export const booleanQuery = z.union([z.boolean(), z.enum(['true', 'false']).transform((value) => value === 'true')])

// Data ISO 8601 com fuso de querystring (ex: 2026-10-01T00:00:00-03:00), idempotente pelo mesmo motivo do booleanQuery.
export const dateTimeQuery = z.union([z.date(), z.iso.datetime({ offset: true }).transform((value) => new Date(value))])

// Param de rota aninhada sob /tenants/:tenantId/...
export const tenantScopeParams = z.object({ tenantId: idSchema })

type ErrorCode = keyof typeof errors

// Mapa `response` de uma rota: os sucessos explícitos e os erros padrão pelos códigos (evita repetir errors[x] em toda rota).
export const responses = (success: Record<number, z.ZodType>, codes: readonly ErrorCode[]) => ({
    ...success,
    ...Object.fromEntries(codes.map((code) => [code, errors[code]])),
})

export const cookieSecurity = [{ cookieAuth: [] }]

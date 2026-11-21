// Serializer de erro do logger: o padrão do pino despeja a query inteira e todos os parâmetros do Drizzle (centenas de linhas
// num insert em lote). Aqui o erro do banco vira uma linha com o começo do SQL e a causa do Postgres, e a pilha encurta.
import pino from 'pino'

const SQL_PREVIEW = 100
const STACK_LINES = 6

const cutStack = (stack: unknown) =>
    typeof stack === 'string' ? stack.split('\n').slice(0, STACK_LINES).join('\n') : stack

// "Failed query: <sql>\nparams: <valores>: <causa>": sem `cause`, a causa é o que vem depois do último ": ".
const dbMessage = (error: { message?: string; query?: unknown; cause?: unknown }) => {
    const cause = (error.cause as { message?: string } | undefined)?.message ?? error.message?.split(': ').at(-1)
    const sql = String(error.query ?? error.message ?? '')
        .replace(/\s+/g, ' ')
        .replace(/^Failed query:\s*/, '')
    const preview = sql.length > SQL_PREVIEW ? `${sql.slice(0, SQL_PREVIEW)}...` : sql
    return `Query falhou (${preview}): ${cause ?? 'sem causa'}`
}

export const serializeError = (error: Error) => {
    const base = pino.stdSerializers.err(error) as Record<string, unknown>
    const { query, params: _params, ...rest } = base as { query?: unknown; params?: unknown } & Record<string, unknown>
    const isDb = error.name === 'DrizzleQueryError' || query !== undefined
    return {
        ...rest,
        ...(isDb ? { message: dbMessage({ message: error.message, query, cause: error.cause }) } : {}),
        stack: cutStack(rest.stack),
    }
}

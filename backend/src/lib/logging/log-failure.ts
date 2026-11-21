// Falha tolerada (melhor esforço): registra o evento sempre com a causa original em `err`, para não perder o rastro.
import type { Logger } from 'pino'
import { logger } from './logger'

export const logFailure = (event: string, err: unknown, extra: Record<string, unknown> = {}, log: Logger = logger) => {
    log.warn({ event, ...extra, err })
}

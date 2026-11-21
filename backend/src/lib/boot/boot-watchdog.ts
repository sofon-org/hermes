// Vigia de boot: dependência que aceita a conexão e não responde (ex: porta do Docker aberta com o Redis ainda subindo)
// pendura o boot para sempre, sem erro e sem sair, e o supervisor nunca reinicia. Estourou o prazo, sai com erro.
import { logger } from '../logging/logger'

export const armBootWatchdog = (timeoutMs: number, onTimeout: () => void) => {
    const timer = setTimeout(onTimeout, timeoutMs)
    return () => clearTimeout(timer)
}

export const exitOnBootTimeout = (timeoutMs: number) => () => {
    logger.error({ event: 'worker.boot_timeout', timeoutMs })
    process.exit(1)
}

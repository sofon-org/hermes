// Importe PRIMEIRO no entrypoint: o vigia arma antes dos imports que conectam (Redis, RabbitMQ). Chame `bootDone()` no fim do boot.
import { armBootWatchdog, exitOnBootTimeout } from './boot-watchdog'

const BOOT_TIMEOUT_MS = 30_000

export const bootDone = armBootWatchdog(BOOT_TIMEOUT_MS, exitOnBootTimeout(BOOT_TIMEOUT_MS))

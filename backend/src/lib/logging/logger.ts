// Logger estruturado com pino. Sempre grava em arquivo (dev e prod); só imprime pretty no console fora de produção.
// Todo log relevante carrega um campo `event` pra facilitar busca/alerta (ver uso em handleError/cache/auth).
import pino from 'pino'
import { env } from '../env'
import { serializeError } from './log-error'

// Exceção deliberada ao env lido na hora: o pino monta os transports (arquivo e console) uma vez, no import, então NODE_ENV,
// LOG_LEVEL e LOG_DIR ficam congelados aqui. Para mudar, reiniciar o processo (os testes usam LOG_ENABLED=false).

const isProduction = env.NODE_ENV === 'production'
const level = env.LOG_LEVEL ?? (isProduction ? 'info' : 'debug')
const logFile = `${env.LOG_DIR}/${isProduction ? 'production' : 'development'}.log`

const targets: pino.TransportTargetOptions[] = [
    // arquivo sempre ativo, independe do ambiente, mkdir:true cria a pasta logs/ se não existir.
    { target: 'pino/file', level, options: { destination: logFile, mkdir: true } },
]

if (!isProduction) {
    // console só em dev, produção não deve imprimir nada em stdout além do que a infra decidir capturar.
    targets.push({ target: 'pino-pretty', level, options: { colorize: true, translateTime: 'SYS:standard' } })
}

// Caminhos que nunca podem ir pro log em claro (senhas, HA1 das contas SIP, headers de auth).
const redact = {
    paths: [
        'password',
        'token',
        'accessToken',
        'clientSecret',
        'ha1',
        'generatedPassword',
        'req.headers.authorization',
        'req.headers["x-hermes-token"]',
    ],
    censor: '[redacted]',
}

export const logger = pino({
    enabled: env.LOG_ENABLED,
    level,
    redact,
    serializers: { err: serializeError },
    transport: { targets },
})

// Logger derivado com campo fixo `scope`, pra identificar de onde o log veio sem repetir a chave em toda chamada.
// Uso típico: integração externa (ex: createScopedLogger('kamailio-rpc')), fila, job.
export const createScopedLogger = (scope: string) => logger.child({ scope })

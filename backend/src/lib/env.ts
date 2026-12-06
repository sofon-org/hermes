// Validação centralizada de env vars: falha rápido com mensagem clara, em vez de `as string` mascarando `undefined`.
// Cada variável é lida e validada na hora do acesso (não congela no import), então um teste que muda process.env já vale.
import { z } from 'zod'

// "false"/vazio/0 -> não confia; "2" -> 2 saltos; "10.0.0.0/8, 172.16.0.1" -> lista. Formato do `trustProxy` do Fastify.
export const parseTrustProxy = (value: string): boolean | number | string[] => {
    const text = value.trim()
    if (text === '' || text.toLowerCase() === 'false' || text === '0') return false
    if (/^\d+$/.test(text)) return Number(text)
    return text
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean)
}

const secret32 = z.string().refine((value) => Buffer.from(value, 'base64').length === 32, {
    message: 'deve ter 32 bytes em base64 (openssl rand -base64 32)',
})
const booleanEnv = (fallback: boolean) =>
    z
        .enum(['true', 'false'])
        .default(fallback ? 'true' : 'false')
        .transform((value) => value === 'true')

export const envSchema = z.object({
    NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
    PORT: z.coerce.number().int().positive().default(3334),
    DATABASE_URL: z.url(),
    REDIS_URL: z.url(),
    RABBITMQ_URL: z.url().optional(),
    // Sem valor padrão de propósito: chave fraca ou esquecida em produção seria um segredo conhecido.
    JWT_SECRET: secret32,
    ACCESS_TOKEN_TTL_SECONDS: z.coerce.number().int().positive().default(900),
    REFRESH_TOKEN_TTL_SECONDS: z.coerce.number().int().positive().default(604800),
    // Atraso máximo para um bloqueio de usuário valer quando ninguém invalida o cache (AuthService.invalidateUser).
    USER_CACHE_TTL_SECONDS: z.coerce.number().int().positive().default(60),
    DB_POOL_MAX: z.coerce.number().int().positive().default(10),
    DB_IDLE_TIMEOUT_SECONDS: z.coerce.number().int().min(0).default(30),
    CORS_ORIGIN: z.string().optional(),
    TRUST_PROXY: z.string().default('false').transform(parseTrustProxy),
    RATE_LIMIT_MAX: z.coerce.number().int().positive().default(1000),
    RATE_LIMIT_DISABLED: booleanEnv(false),
    RATE_LIMIT_ALLOWLIST: z
        .string()
        .default('')
        .transform((value) =>
            value
                .split(',')
                .map((item) => item.trim())
                .filter(Boolean),
        ),
    // JSON-RPC do Kamailio (xhttp, porta 5071) e o token exigido no header X-Hermes-Token (ADR-0002).
    KAMAILIO_RPC_URL: z.url().default('http://127.0.0.1:5071/RPC'),
    KAMAILIO_RPC_TOKEN: z.string().min(16),
    // Pasta dos binários pg_dump e pg_restore (backup do sistema, /system). Vazio = usa o PATH (a imagem de produção instala o postgresql18-client).
    PG_BIN_DIR: z.string().optional(),
    // Primeiro acesso (POST /bootstrap): em produção o token é obrigatório, senão quem chegar primeiro ao servidor vira super_admin.
    // Em dev vazio vale (a rota só funciona com o sistema sem nenhum usuário).
    BOOTSTRAP_TOKEN: z.string().min(16).optional(),
    // Aviso de versão nova no painel (GET /system/version): lê o package.json da main deste repositório público.
    GITHUB_REPO: z.string().default('sofon-org/hermes'),
    // Porta de controle (ng) do RTPengine, lida pela aba Infraestrutura do Monitoramento (estatísticas de mídia). Em produção ele
    // roda na rede do host e escuta em 127.0.0.1:22222; em dev o compose publica essa porta no loopback.
    RTPENGINE_NG_ADDR: z.string().default('127.0.0.1:22222'),
    // Janela de agrupamento dos reloads: várias escritas seguidas viram um reload só por alvo.
    KAMAILIO_RELOAD_DEBOUNCE_MS: z.coerce.number().int().min(0).default(1000),
    // Alerta de fraude: chamadas para operadora por conta num minuto que geram alerta, e de quanto em quanto tempo o worker lê.
    FRAUD_CALLS_PER_MINUTE: z.coerce.number().int().positive().default(30),
    FRAUD_POLL_SECONDS: z.coerce.number().int().positive().default(30),
    // Rede de segurança: de quanto em quanto tempo o worker recarrega TUDO no Kamailio (pedido de reload perdido se corrige sozinho).
    // Com muitas tarifas e rotas o reload completo pesa: suba este valor (ex: 1800) em vez de recarregar a cada 5 min.
    KAMAILIO_FULL_RELOAD_SECONDS: z.coerce.number().int().min(60).default(300),
    // Monitoramento: de quanto em quanto tempo o worker confere troncos (sonda OPTIONS do Kamailio) e ramais registrados.
    MONITOR_POLL_SECONDS: z.coerce.number().int().min(5).default(15),
    // Webhook de alerta (formato Discord e Slack: {content, text}). Vazio = só grava o histórico, sem avisar ninguém.
    MONITOR_WEBHOOK_URL: z.url().optional(),
    // Ramais que caem juntos numa rodada para disparar um único alerta de queda em massa (provável falha de rede ou do Hermes).
    MONITOR_MASS_DROP_THRESHOLD: z.coerce.number().int().min(2).default(5),
    MONITOR_EVENTS_RETENTION_DAYS: z.coerce.number().int().min(1).default(90),
    // Mesmo valor do AUTH_FAIL_LIMIT do Kamailio (falhas de autenticação por IP até o bloqueio): só serve para o painel marcar quem passou do limite.
    AUTH_FAIL_LIMIT: z.coerce.number().int().positive().default(30),
    // Token do endpoint Prometheus (/monitoring/prometheus). Sem token o endpoint fica desligado (404).
    METRICS_TOKEN: z.string().min(16).optional(),
    // Quantos meses de CDR ficam no banco (partições mais velhas são apagadas pelo worker).
    CDR_RETENTION_MONTHS: z.coerce.number().int().min(1).default(24),
    // Integração IXC (fase 7): sem URL e token a sincronização fica desligada. Token no formato do IXC ("id:token").
    IXC_BASE_URL: z.url().optional(),
    IXC_TOKEN: z.string().min(3).optional(),
    IXC_SYNC_SECONDS: z.coerce.number().int().min(30).default(300),
    // fração máxima de tenants que uma rodada pode bloquear; acima disso aborta (defeito no IXC, não inadimplência em massa)
    IXC_MAX_BLOCK_RATIO: z.coerce.number().min(0).max(1).default(0.3),
    LOG_ENABLED: booleanEnv(true),
    LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace']).optional(),
    LOG_DIR: z.string().default('logs'),
})

type Env = z.infer<typeof envSchema>

// Variável vazia no .env (ex: `LOG_LEVEL=`) vale como ausente: cai no padrão ou no opcional.
const rawEnv = (key: string) => (process.env[key] === '' ? undefined : process.env[key])

const readEnv = <K extends keyof Env>(key: K): Env[K] => {
    const parsed = envSchema.shape[key].safeParse(rawEnv(key))
    if (!parsed.success) {
        throw new Error(`Env ${String(key)} inválida: ${parsed.error.issues.map((issue) => issue.message).join(', ')}`)
    }
    return parsed.data as Env[K]
}

export const env = new Proxy({} as Env, { get: (_target, key) => readEnv(key as keyof Env) })

// Boot da API e do worker: valida tudo de uma vez e lista todas as variáveis com problema, não só a primeira.
export const assertEnv = () => {
    const parsed = envSchema.safeParse(
        Object.fromEntries(Object.keys(envSchema.shape).map((key) => [key, rawEnv(key)])),
    )
    if (parsed.success) return
    const lines = parsed.error.issues.map((issue) => `  - ${issue.path.join('.')}: ${issue.message}`)
    throw new Error(`Variáveis de ambiente inválidas:\n${lines.join('\n')}`)
}

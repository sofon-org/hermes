// Motivos de queda que a API devolve em `detail`: códigos estáveis (o painel traduz) com texto em inglês para alerta de webhook.
// Linhas antigas de `monitor_state` e `monitor_events` ainda guardam o texto em português: o painel mostra como vier.
export const DETAIL_TEXT = {
    trunk_no_options: 'No reply to OPTIONS',
    postgres_down: 'Does not answer the query',
    redis_down: 'Does not answer the ping',
    kamailio_down: 'RPC does not answer',
    rabbitmq_down: 'Broker does not answer',
    worker_stale: 'No recent check: CDR, reload and monitoring stop',
    rtpengine_partial: '{active} of {total} instances answer',
    rtpengine_none: 'No instance configured',
} as const

export type DetailCode = keyof typeof DETAIL_TEXT

export const detailText = (code: string, params?: Record<string, string | number>) =>
    (DETAIL_TEXT[code as DetailCode] ?? code).replace(/\{(\w+)\}/g, (_, key: string) => String(params?.[key] ?? ''))

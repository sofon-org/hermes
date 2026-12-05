// Aviso por webhook (formato Discord e Slack). Melhor esforço: falha vira log e nunca derruba o ciclo de monitoramento.
import { env } from '../../lib/env'
import { logFailure } from '../../lib/logging/log-failure'

export const sendAlert = async (text: string) => {
    if (!env.MONITOR_WEBHOOK_URL) return
    try {
        const response = await fetch(env.MONITOR_WEBHOOK_URL, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ content: text, text }),
            signal: AbortSignal.timeout(5000),
        })
        if (!response.ok) logFailure('monitoring.alert_rejected', new Error(`HTTP ${response.status}`), {})
    } catch (error) {
        logFailure('monitoring.alert_failed', error, {})
    }
}

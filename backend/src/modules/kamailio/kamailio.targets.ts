// Alvos de reload do Kamailio (ADR-0002): cada alvo é um cache em memória lido de uma view kam_* e os comandos RPC que o
// recarregam. Quem grava na API diz quais alvos a escrita afeta; o worker agrupa e chama o RPC.
export const RELOAD_TARGETS = ['domain', 'permissions', 'htable', 'dialplan', 'drouting', 'dispatcher', 'uac'] as const
export type ReloadTarget = (typeof RELOAD_TARGETS)[number]

// Tabelas do htable carregadas do banco (mesmos nomes do kamailio.cfg).
export const HTABLES = ['tenant', 'acct', 'did'] as const

// minIntervalMs: o uac recusa reload a menos de 30 s do anterior, então o reloader espera o que falta.
// emptyError: resposta do Kamailio quando não há nada para carregar (ex: nenhum tronco com REGISTER): conta como sucesso.
export type ReloadCommand = { method: string; params?: unknown[]; minIntervalMs?: number; emptyError?: RegExp }

export const reloadCommands: Record<ReloadTarget, readonly ReloadCommand[]> = {
    domain: [{ method: 'domain.reload' }],
    permissions: [{ method: 'permissions.addressReload' }],
    htable: HTABLES.map((table) => ({ method: 'htable.reload', params: [table] })),
    dialplan: [{ method: 'dialplan.reload' }],
    drouting: [{ method: 'drouting.reload' }],
    dispatcher: [{ method: 'dispatcher.reload' }],
    uac: [{ method: 'uac.reg_reload', minIntervalMs: 31_000, emptyError: /Failed to shift records/ }],
}

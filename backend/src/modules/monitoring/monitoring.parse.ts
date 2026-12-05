// Leitura do que o Kamailio devolve por RPC: estado dos troncos (dispatcher.list) e ramais registrados (ul.dump).
// Funções puras e tolerantes: formato inesperado vira mapa vazio, nunca exceção.
type Json = Record<string, unknown>

const asRecord = (value: unknown): Json => (value && typeof value === 'object' ? (value as Json) : {})
// O JSON-RPC devolve lista quando há vários itens e objeto quando há um só (em alguns módulos).
const asList = (value: unknown): unknown[] => (Array.isArray(value) ? value : value ? [value] : [])

export type TrunkProbe = { up: boolean; uri: string }

// FLAGS do dispatcher: A ativo, I inativo, D desabilitado, T testando (falhou, ainda abaixo do limiar), P sondado.
// Só I e D contam como tronco fora do ar. O trunk id vem nos attrs ("trunk=<id>").
export const parseTrunkProbes = (result: unknown): Map<string, TrunkProbe> => {
    const probes = new Map<string, TrunkProbe>()
    for (const record of asList(asRecord(result).RECORDS)) {
        const set = asRecord(asRecord(record).SET)
        for (const target of asList(set.TARGETS)) {
            const dest = asRecord(asRecord(target).DEST)
            const body = String(asRecord(dest.ATTRS).BODY ?? '')
            const trunkId = /(?:^|;)trunk=([^;]+)/.exec(body)?.[1]
            if (!trunkId) continue
            const flags = String(dest.FLAGS ?? '')
            probes.set(trunkId, { up: !/[ID]/.test(flags), uri: String(dest.URI ?? '') })
        }
    }
    return probes
}

export type Registration = { address: string; userAgent: string | null }

// Chave: "usuario@dominio" em minúsculas. Vale o primeiro contato (o ramal está online se tem ao menos um).
export const parseRegistrations = (result: unknown): Map<string, Registration> => {
    const registrations = new Map<string, Registration>()
    for (const domain of asList(asRecord(result).Domains)) {
        for (const aor of asList(asRecord(asRecord(domain).Domain).AoRs)) {
            const info = asRecord(asRecord(aor).Info)
            const key = String(info.AoR ?? '').toLowerCase()
            const contact = asRecord(asRecord(asList(info.Contacts)[0]).Contact)
            if (!key || Object.keys(contact).length === 0) continue
            const received = String(contact.Received ?? '')
            const agent = String(contact['User-Agent'] ?? '')
            registrations.set(key, {
                // IP e porta de onde o telefone registrou (Received, atrás de NAT) ou o contato anunciado
                address: received.replace(/^sip:/, '') || String(contact.Address ?? '').replace(/^sip:[^@]*@/, ''),
                userAgent: agent && agent !== 'n/a' ? agent : null,
            })
        }
    }
    return registrations
}

// Parser dos RPCs do Kamailio e plano de transições do monitoramento.
import { describe, expect, test } from 'bun:test'
import { parseRegistrations, parseTrunkProbes } from '../monitoring.parse'
import { formatSeconds, keyOf, type Observed, planTransitions, type Stored } from '../monitoring.plan'

const dispatcher = (flags: string, body = 'trunk=t1') => ({
    NRSETS: 1,
    RECORDS: [
        { SET: { ID: 1, TARGETS: [{ DEST: { URI: 'sip:10.0.0.1:5060', FLAGS: flags, ATTRS: { BODY: body } } }] } },
    ],
})

describe('parseTrunkProbes', () => {
    test('A e AP estão no ar; I, IP e D caíram; T (testando) ainda conta como no ar', () => {
        expect(parseTrunkProbes(dispatcher('AP')).get('t1')?.up).toBe(true)
        expect(parseTrunkProbes(dispatcher('TP')).get('t1')?.up).toBe(true)
        expect(parseTrunkProbes(dispatcher('IP')).get('t1')?.up).toBe(false)
        expect(parseTrunkProbes(dispatcher('DP')).get('t1')?.up).toBe(false)
    })
    test('lê o id do tronco nos attrs e ignora destino sem ele', () => {
        expect(parseTrunkProbes(dispatcher('AP', 'x=1;trunk=abc;y=2')).has('abc')).toBe(true)
        expect(parseTrunkProbes(dispatcher('AP', 'sem-tronco')).size).toBe(0)
    })
    test('formato inesperado vira mapa vazio', () => {
        expect(parseTrunkProbes(null).size).toBe(0)
        expect(parseTrunkProbes({ RECORDS: 'x' }).size).toBe(0)
    })
})

describe('parseRegistrations', () => {
    const dump = {
        Domains: [
            {
                Domain: {
                    AoRs: [
                        {
                            Info: {
                                AoR: '1001@Empresax.Voip.Hermes.Local',
                                Contacts: [
                                    {
                                        Contact: {
                                            Address: 'sip:1001@172.30.0.7:33189',
                                            Received: 'sip:200.1.2.3:5060',
                                            'User-Agent': 'Yealink T31',
                                        },
                                    },
                                ],
                            },
                        },
                        { Info: { AoR: '1002@x', Contacts: [] } },
                    ],
                },
            },
        ],
    }
    test('chave em minúsculas, IP de origem e user-agent', () => {
        const registrations = parseRegistrations(dump)
        expect(registrations.get('1001@empresax.voip.hermes.local')).toEqual({
            address: '200.1.2.3:5060',
            userAgent: 'Yealink T31',
        })
    })
    test('AoR sem contato não conta como registrado', () => {
        expect(parseRegistrations(dump).has('1002@x')).toBe(false)
    })
    test('user-agent n/a vira nulo', () => {
        const withNa = structuredClone(dump)
        const contact = withNa.Domains.at(0)?.Domain.AoRs.at(0)?.Info.Contacts.at(0)?.Contact
        if (contact) contact['User-Agent'] = 'n/a'
        expect([...parseRegistrations(withNa).values()][0]?.userAgent).toBeNull()
    })
})

const now = new Date('2026-12-04T20:00:00Z')
const obs = (entityType: Observed['entityType'], entityId: string, state: Observed['state']): Observed => ({
    entityType,
    entityId,
    name: entityId,
    tenantId: null,
    state,
    detail: null,
})

describe('planTransitions', () => {
    test('primeira leitura: tronco caído gera evento, ramal offline e tronco no ar não', () => {
        const { events } = planTransitions(
            new Map(),
            [obs('trunk', 'a', 'down'), obs('trunk', 'b', 'up'), obs('extension', 'e', 'offline')],
            now,
        )
        expect(events.map((event) => event.entityId)).toEqual(['a'])
    })
    test('mudança gera evento com a duração do estado anterior e reinicia o since', () => {
        const since = new Date(now.getTime() - 125_000)
        const stored = new Map<string, Stored>([[keyOf('trunk', 'a'), { state: 'up', since }]])
        const { events, upserts } = planTransitions(stored, [obs('trunk', 'a', 'down')], now)
        expect(events[0]).toMatchObject({ state: 'down', previousSeconds: 125 })
        expect(upserts[0]?.since).toEqual(now)
    })
    test('sem mudança não gera evento e mantém o since', () => {
        const since = new Date(now.getTime() - 60_000)
        const stored = new Map<string, Stored>([[keyOf('extension', 'e'), { state: 'online', since }]])
        const { events, upserts } = planTransitions(stored, [obs('extension', 'e', 'online')], now)
        expect(events).toHaveLength(0)
        expect(upserts[0]?.since).toEqual(since)
    })
})

describe('formatSeconds', () => {
    test('escolhe a maior unidade', () => {
        expect(formatSeconds(45)).toBe('45 s')
        expect(formatSeconds(125)).toBe('2 min')
        expect(formatSeconds(7300)).toBe('2 h')
        expect(formatSeconds(200000)).toBe('2 d')
    })
})

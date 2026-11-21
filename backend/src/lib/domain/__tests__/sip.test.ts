import { describe, expect, test } from 'bun:test'
import { computeHa1, e164Schema, prefixSchema, sipDomainSchema, sipUsernameSchema } from '../sip'

describe('e164Schema', () => {
    test('tira o + e aceita E.164', () => {
        expect(e164Schema.parse('+551130001000')).toBe('551130001000')
        expect(e164Schema.parse(' 5511912345678 ')).toBe('5511912345678')
    })
    test('recusa formato nacional, letras e zero à esquerda', () => {
        for (const value of ['011912345678', '11abc', '0551130001000', '123']) {
            expect(e164Schema.safeParse(value).success).toBe(false)
        }
    })
})

describe('prefixSchema', () => {
    test('só dígitos, vazio vale como rota padrão', () => {
        expect(prefixSchema.parse('5511')).toBe('5511')
        expect(prefixSchema.parse('')).toBe('')
        expect(prefixSchema.safeParse('+55').success).toBe(false)
    })
})

describe('sipUsernameSchema e sipDomainSchema', () => {
    test('normaliza para minúsculas e recusa caractere que quebra a URI', () => {
        expect(sipUsernameSchema.parse('Ramal.1001')).toBe('ramal.1001')
        expect(sipUsernameSchema.safeParse('a@b').success).toBe(false)
        expect(sipDomainSchema.parse('Empresa.VOIP.exemplo.com.br')).toBe('empresa.voip.exemplo.com.br')
        expect(sipDomainSchema.safeParse('sem_ponto').success).toBe(false)
    })
})

describe('computeHa1', () => {
    test('md5 de usuário:realm:senha (RFC 2617)', () => {
        expect(computeHa1('1001', 'empresa.voip', 'segredo')).toBe(
            new Bun.CryptoHasher('md5').update('1001:empresa.voip:segredo').digest('hex'),
        )
    })
})

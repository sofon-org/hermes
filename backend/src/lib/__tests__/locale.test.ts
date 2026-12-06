import { expect, test } from 'bun:test'
import { resolveLocale } from '../locale'

test('Accept-Language: português vira pt-BR, o resto e a ausência viram inglês', () => {
    expect(resolveLocale('pt-BR,pt;q=0.9,en;q=0.8')).toBe('pt-BR')
    expect(resolveLocale('pt')).toBe('pt-BR')
    expect(resolveLocale('en-US')).toBe('en')
    expect(resolveLocale('fr-FR')).toBe('en')
    expect(resolveLocale(undefined)).toBe('en')
})

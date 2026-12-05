// Entrada do primeiro acesso: senha mínima, domínio com ponto, plano com nome padrão e campos extras recusados.
import { describe, expect, test } from 'bun:test'
import { bootstrapSchema } from '../schemas/bootstrap.schema'

const valid = {
    name: 'Maria',
    email: 'Maria@Empresa.com',
    password: 'senha-bem-longa-1',
    sipBaseDomain: 'VOIP.exemplo.com.br',
}

describe('bootstrapSchema', () => {
    test('normaliza e-mail e domínio e dá nome ao plano', () => {
        const parsed = bootstrapSchema.parse(valid)
        expect(parsed.email).toBe('maria@empresa.com')
        expect(parsed.sipBaseDomain).toBe('voip.exemplo.com.br')
        expect(parsed.routePlanName).toBe('Padrão')
    })

    test('recusa senha curta, domínio sem ponto e campo desconhecido', () => {
        expect(bootstrapSchema.safeParse({ ...valid, password: 'curta' }).success).toBe(false)
        expect(bootstrapSchema.safeParse({ ...valid, sipBaseDomain: 'localhost' }).success).toBe(false)
        expect(bootstrapSchema.safeParse({ ...valid, role: 'super_admin' }).success).toBe(false)
    })
})

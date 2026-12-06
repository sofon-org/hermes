import { describe, expect, test } from 'bun:test'
import { generatePassword } from '../password'

describe('generatePassword', () => {
    test('tem 16 caracteres com minúscula, maiúscula, número e especial', () => {
        for (let i = 0; i < 500; i++) {
            const password = generatePassword()
            expect(password).toHaveLength(16)
            expect(password).toMatch(/[a-z]/)
            expect(password).toMatch(/[A-Z]/)
            expect(password).toMatch(/\d/)
            expect(password).toMatch(/[!@#*\-_=+?]/)
        }
    })

    test('só usa caracteres seguros e sem ambiguidade', () => {
        for (let i = 0; i < 500; i++) expect(generatePassword()).toMatch(/^[a-zA-Z2-9!@#*\-_=+?]+$/)
        for (let i = 0; i < 500; i++) expect(generatePassword()).not.toMatch(/[0O1lI]/)
    })

    test('não repete', () => {
        expect(new Set(Array.from({ length: 200 }, generatePassword)).size).toBe(200)
    })
})

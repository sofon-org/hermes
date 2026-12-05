// Observação interna: vazio limpa, passa do limite recusa, e só super_admin lê e escreve.
import { describe, expect, test } from 'bun:test'
import { AppError } from '../../errors'
import { assertCanWriteNote, INTERNAL_NOTE_MAX, internalNoteSchema, noteFor } from '../internal-note'

describe('internalNoteSchema', () => {
    test('apara o texto e transforma vazio em null', () => {
        expect(internalNoteSchema.parse('  cliente VIP  ')).toBe('cliente VIP')
        expect(internalNoteSchema.parse('   ')).toBeNull()
        expect(internalNoteSchema.parse(null)).toBeNull()
    })

    test('recusa acima do limite', () => {
        expect(internalNoteSchema.safeParse('a'.repeat(INTERNAL_NOTE_MAX + 1)).success).toBe(false)
    })
})

describe('permissão', () => {
    test('só o super_admin lê a observação', () => {
        expect(noteFor({ role: 'super_admin' }, 'x')).toBe('x')
        expect(noteFor({ role: 'admin' }, 'x')).toBeNull()
        expect(noteFor({ role: 'user' }, 'x')).toBeNull()
    })

    test('admin do tenant não consegue enviar, nem para limpar', () => {
        expect(() => assertCanWriteNote({ role: 'admin' }, { internalNote: 'x' })).toThrow(AppError)
        expect(() => assertCanWriteNote({ role: 'admin' }, { internalNote: null })).toThrow(AppError)
        expect(() => assertCanWriteNote({ role: 'admin' }, {})).not.toThrow()
        expect(() => assertCanWriteNote({ role: 'super_admin' }, { internalNote: 'x' })).not.toThrow()
    })
})

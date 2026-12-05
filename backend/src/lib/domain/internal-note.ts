// Observação interna: texto livre da equipe do provedor sobre tenant, usuário, conta SIP ou DID.
// Só o super_admin lê e escreve; o tenant nunca vê (a resposta devolve null) nem consegue enviar.
import { z } from 'zod'
import { AppError } from '../errors'
import { type Actor, isSuperAdmin } from './roles'

export const INTERNAL_NOTE_MAX = 1000

// Texto vazio vira null (limpa a observação).
export const internalNoteSchema = z
    .string()
    .trim()
    .max(INTERNAL_NOTE_MAX)
    .transform((value) => value || null)
    .nullable()

export const noteFor = (actor: Pick<Actor, 'role'>, note: string | null) => (isSuperAdmin(actor) ? note : null)

export const assertCanWriteNote = (actor: Pick<Actor, 'role'>, input: { internalNote?: string | null }) => {
    if (input.internalNote !== undefined && !isSuperAdmin(actor))
        throw new AppError('Sem permissão para definir a observação interna', 403)
}

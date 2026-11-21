// Primeira linha de um INSERT/UPDATE ... RETURNING que obrigatoriamente devolve uma: sem cast, falha de forma controlada.
import { AppError } from './errors'

export const requireReturned = <T>(rows: readonly T[]): T => {
    const [row] = rows
    if (row === undefined) throw new AppError('A gravação não devolveu a linha esperada', 500)
    return row
}

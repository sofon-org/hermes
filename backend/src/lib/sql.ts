import { type AnyColumn, type SQL, sql } from 'drizzle-orm'

// Escapa os curingas do LIKE/ILIKE (`\`, `%`, `_`) para o valor digitado pelo usuário valer como texto literal.
export const escapeLike = (value: string) => value.replace(/[\\%_]/g, '\\$&')

// Busca sem acento nem maiúscula. O banco não tem a extensão `unaccent`, então o dobramento é feito com `translate`.
const ACCENTED = 'áàâãäéèêëíìîïóòôõöúùûüçÁÀÂÃÄÉÈÊËÍÌÎÏÓÒÔÕÖÚÙÛÜÇ'
const PLAIN = 'aaaaaeeeeiiiiooooouuuucAAAAAEEEEIIIIOOOOOUUUUC'

export const foldText = (value: string) =>
    value
        .normalize('NFD')
        .replace(/\p{Diacritic}/gu, '')
        .toLowerCase()

// A coluna sem acento e em minúsculas, para comparar com texto já dobrado por `foldText`.
export const foldedColumn = (column: AnyColumn): SQL => sql`lower(translate(${column}, ${ACCENTED}, ${PLAIN}))`

// "contém" sem acento e sem diferenciar maiúscula: "manutencao" acha "MANUTENÇÃO".
export const foldedLike = (column: AnyColumn, search: string): SQL =>
    sql`${foldedColumn(column)} like ${`%${escapeLike(foldText(search))}%`}`

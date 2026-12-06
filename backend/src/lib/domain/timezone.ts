// Fuso da empresa: nome IANA ("America/Sao_Paulo"). O padrão é o de São Paulo; o Brasil não tem mais horário de verão,
// então cada fuso brasileiro é um deslocamento fixo em relação ao UTC.
import { z } from 'zod'

export const DEFAULT_TIMEZONE = 'America/Sao_Paulo'

export const isValidTimeZone = (value: string) => {
    try {
        new Intl.DateTimeFormat('pt-BR', { timeZone: value })
        return true
    } catch {
        return false
    }
}

export const timeZoneSchema = z.string().trim().max(64).refine(isValidTimeZone, 'validation.time_zone_invalid')

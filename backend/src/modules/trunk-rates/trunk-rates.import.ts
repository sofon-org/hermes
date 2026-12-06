// Validação do import de tarifas: cada linha é conferida sozinha, a ruim é recusada com o motivo e o resto segue.
import { isErrorCode } from '../../lib/error-codes'
import { createTrunkRateSchema, type ImportRow } from './schemas/trunk-rate.schema'

export type ValidRate = {
    prefix: string
    costPerMinute: number
    connectionFee: number
    minSeconds: number
    incrementSeconds: number
}
// `reason` é um código de erro (catálogo ou `zod.<code>`), o painel traduz.
export type RejectedRow = { row: number; prefix: string | null; reason: string }

// CSV vira texto: aceita "0,05" (vírgula decimal) e espaços, mas não vazio nem lixo ("1e3", "abc").
const toNumber = (value: string | number | undefined): number | undefined => {
    if (typeof value === 'number' || value === undefined) return value
    const text = value.trim().replace(',', '.')
    return /^\d+(\.\d+)?$/.test(text) ? Number(text) : Number.NaN
}

export const validateImportRows = (rows: ImportRow[]) => {
    const valid: ValidRate[] = []
    const rejected: RejectedRow[] = []
    const seen = new Set<string>()

    rows.forEach((raw, index) => {
        const row = index + 1
        const rawPrefix = String(raw.prefix).trim().replace(/^\+/, '')
        const parsed = createTrunkRateSchema.safeParse({
            prefix: String(raw.prefix),
            costPerMinute: toNumber(raw.costPerMinute),
            // vazio no CSV = padrão (incremento 1 s, sem mínimo, sem taxa)
            incrementSeconds: raw.incrementSeconds === '' ? undefined : toNumber(raw.incrementSeconds),
            minSeconds: raw.minSeconds === '' ? undefined : toNumber(raw.minSeconds),
            connectionFee: raw.connectionFee === '' ? undefined : toNumber(raw.connectionFee),
        })
        if (!parsed.success) {
            const issue = parsed.error.issues[0]
            const typeError: Record<string, string> = {
                costPerMinute: 'validation.rate_cost_invalid',
                incrementSeconds: 'validation.rate_increment_invalid',
                minSeconds: 'validation.rate_min_invalid',
                connectionFee: 'validation.rate_fee_invalid',
            }
            const reason =
                (issue?.code === 'invalid_type' && typeError[String(issue.path[0])]) ||
                (issue && (isErrorCode(issue.message) ? issue.message : `zod.${issue.code}`))
            rejected.push({ row, prefix: rawPrefix || null, reason: reason ?? 'validation.row_invalid' })
            return
        }
        if (seen.has(parsed.data.prefix)) {
            rejected.push({
                row,
                prefix: parsed.data.prefix,
                reason: 'validation.duplicate_prefix',
            })
            return
        }
        seen.add(parsed.data.prefix)
        valid.push(parsed.data)
    })
    return { valid, rejected }
}

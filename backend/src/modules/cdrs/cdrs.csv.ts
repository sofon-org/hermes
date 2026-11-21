// CSV do CDR (separador ";", padrão do Excel em pt-BR). Campo com ; aspas ou quebra de linha vai entre aspas; campo que
// começa com = + - @ ganha um apóstrofo, para o Excel não executar fórmula (CSV injection).
const COLUMNS = [
    'id',
    'callId',
    'direction',
    'tenantId',
    'sipAccountId',
    'trunkId',
    'did',
    'src',
    'dst',
    'startedAt',
    'answeredAt',
    'endedAt',
    'duration',
    'sipCode',
    'q850Cause',
] as const

type Row = Record<(typeof COLUMNS)[number], string | number | null>

export const csvCell = (value: string | number | null) => {
    if (value === null) return ''
    let text = String(value)
    if (/^[=+\-@]/.test(text)) text = `'${text}`
    return /[;"\n\r]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text
}

export const toCsv = (rows: Row[]) =>
    [COLUMNS.join(';'), ...rows.map((row) => COLUMNS.map((column) => csvCell(row[column])).join(';'))].join('\n')

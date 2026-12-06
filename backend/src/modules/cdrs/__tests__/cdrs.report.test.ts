// Relatório do CDR: rótulos em português, XLSX legível de volta e PDF válido.
import { describe, expect, test } from 'bun:test'
import ExcelJS from 'exceljs'
import { buildPdf, formatDuration, type ReportCdr, type ReportMeta, resultOf, streamXlsx } from '../cdrs.report'

const row = (over: Partial<ReportCdr> = {}): ReportCdr => ({
    startedAt: new Date('2026-12-05T16:10:00Z'),
    direction: 'outbound',
    tenantName: 'Empresa X',
    src: '551130001000',
    dst: '5511987654321',
    did: null,
    trunkName: 'Operadora B',
    duration: 125,
    answered: true,
    sipCode: 200,
    q850Cause: null,
    estimatedCost: 0.1234,
    ...over,
})

const meta = (over: Partial<ReportMeta> = {}): ReportMeta => ({
    locale: 'pt-BR',
    timeZone: 'America/Manaus',
    from: new Date('2026-12-01T00:00:00Z'),
    to: new Date('2026-12-06T00:00:00Z'),
    generatedAt: new Date('2026-12-05T18:00:00Z'),
    internal: true,
    omitted: 0,
    ...over,
})

// Junta o stream do XLSX em um Buffer, como o navegador recebe o download.
const buildXlsx = async (rows: ReportCdr[], over: ReportMeta, batchSize = 1000) => {
    const batches = (async function* () {
        for (let i = 0; i < rows.length; i += batchSize) yield rows.slice(i, i + batchSize)
    })()
    const chunks: Buffer[] = []
    for await (const chunk of streamXlsx(batches, over)) chunks.push(chunk as Buffer)
    return Buffer.concat(chunks)
}

describe('rótulos', () => {
    test('duração em m:ss e resultado com o motivo', () => {
        expect(formatDuration(125)).toBe('2:05')
        expect(resultOf(row(), 'pt-BR')).toBe('Atendida')
        expect(resultOf(row({ answered: false, sipCode: 480, q850Cause: 20 }), 'pt-BR')).toBe('Falha: Conta offline')
        expect(resultOf(row({ answered: false, sipCode: 500, q850Cause: null }), 'pt-BR')).toBe('Falha (SIP 500)')
    })
})

describe('inglês', () => {
    test('resultado, cabeçalho e aba no idioma pedido', async () => {
        expect(resultOf(row({ answered: false, sipCode: 486, q850Cause: 17 }), 'en')).toBe('Failed: Busy')
        expect(resultOf(row({ answered: false, sipCode: 500, q850Cause: null }), 'en')).toBe('Failed (SIP 500)')
        const buffer = await buildXlsx([row()], meta({ locale: 'en' }))
        const book = new ExcelJS.Workbook()
        await book.xlsx.load(buffer as unknown as ArrayBuffer)
        const sheet = book.getWorksheet('Calls')
        expect(sheet?.getRow(4).values).toContain('Trunk')
        expect(sheet?.getRow(5).getCell(2).value).toBe('Outbound')
    })
})

describe('XLSX', () => {
    test('lê de volta com cabeçalho, horário no fuso da empresa e colunas internas', async () => {
        const buffer = await buildXlsx([row(), row({ answered: false, sipCode: 486, q850Cause: 17 })], meta())
        const book = new ExcelJS.Workbook()
        await book.xlsx.load(buffer as unknown as ArrayBuffer)
        const sheet = book.getWorksheet('Chamadas')
        expect(sheet?.getRow(4).values).toContain('Tronco')
        // 16:10 UTC é 12:10 em Manaus (UTC-4)
        expect(String(sheet?.getRow(5).getCell(1).value)).toContain('12:10')
        expect(sheet?.getRow(6).getCell(9).value).toBe('Falha: Ocupado')
    })

    test('para a empresa cliente não há empresa, tronco nem custo', async () => {
        const buffer = await buildXlsx([row()], meta({ internal: false }))
        const book = new ExcelJS.Workbook()
        await book.xlsx.load(buffer as unknown as ArrayBuffer)
        const header = book.getWorksheet('Chamadas')?.getRow(4).values as unknown[]
        expect(header).not.toContain('Tronco')
        expect(header).not.toContain('Empresa')
        expect(header).not.toContain('Custo estimado')
    })
})

describe('XLSX em fluxo', () => {
    test('vários lotes viram uma planilha só, na ordem', async () => {
        const rows = Array.from({ length: 2500 }, (_, i) => row({ src: String(i) }))
        const book = new ExcelJS.Workbook()
        await book.xlsx.load((await buildXlsx(rows, meta(), 1000)) as unknown as ArrayBuffer)
        const sheet = book.getWorksheet('Chamadas')
        expect(sheet?.rowCount).toBe(4 + 2500)
        expect(String(sheet?.getRow(5).getCell(4).value)).toBe('0')
        expect(String(sheet?.getRow(2504).getCell(4).value)).toBe('2499')
    })
})

describe('PDF', () => {
    test('gera um PDF válido, com várias páginas quando há muitas linhas', async () => {
        const one = await buildPdf([row()], meta())
        expect(one.subarray(0, 5).toString()).toBe('%PDF-')
        const many = await buildPdf(
            Array.from({ length: 200 }, () => row()),
            meta({ omitted: 1 }),
        )
        expect(many.length).toBeGreaterThan(one.length)
        expect(many.toString('latin1').match(/\/Type \/Page\b/g)?.length).toBeGreaterThan(2)
    })
})

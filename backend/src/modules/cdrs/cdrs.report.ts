// Relatório do CDR para leitura humana (XLSX e PDF): colunas em português, nomes no lugar de ids, horário no fuso da empresa.
// O CSV continua o formato de máquina (ids e horário ISO em UTC).
import { PassThrough, type Readable } from 'node:stream'
import ExcelJS from 'exceljs'
import PDFDocument from 'pdfkit'

export type ReportCdr = {
    startedAt: Date
    direction: 'outbound' | 'inbound' | 'internal'
    tenantName: string | null
    src: string | null
    dst: string | null
    did: string | null
    trunkName: string | null
    duration: number
    answered: boolean
    sipCode: number
    q850Cause: number | null
    estimatedCost: number | null
}

export type ReportMeta = {
    timeZone: string
    from: Date
    to: Date
    generatedAt: Date
    // empresa, tronco e custo só aparecem para o provedor
    internal: boolean
    // linhas que ficaram de fora do PDF (limite de páginas); 0 = completo
    omitted: number
}

const DIRECTION_LABELS = { outbound: 'Saída', inbound: 'Entrada', internal: 'Interna' } as const

const REASON_LABELS: Record<string, string> = {
    '480/20': 'Conta offline',
    '486/17': 'Ocupado',
    '404/1': 'Número inexistente',
    '403/21': 'Bloqueado',
    '503/34': 'Limite de canais',
    '503/38': 'Operadoras falharam',
}

export const resultOf = (row: Pick<ReportCdr, 'answered' | 'sipCode' | 'q850Cause'>) => {
    if (row.answered) return 'Atendida'
    const reason = row.q850Cause === null ? null : REASON_LABELS[`${row.sipCode}/${row.q850Cause}`]
    return reason ? `Falha: ${reason}` : `Falha (SIP ${row.sipCode})`
}

export const formatDuration = (seconds: number) =>
    `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`

const dateTimeFormat = (timeZone: string) =>
    new Intl.DateTimeFormat('pt-BR', { timeZone, dateStyle: 'short', timeStyle: 'medium' })

type Column = { header: string; width: number; value: (row: ReportCdr, format: Intl.DateTimeFormat) => string | number }

const columns = (internal: boolean): Column[] => [
    { header: 'Data e hora', width: 17, value: (row, format) => format.format(row.startedAt) },
    { header: 'Direção', width: 9, value: (row) => DIRECTION_LABELS[row.direction] },
    ...(internal ? [{ header: 'Empresa', width: 20, value: (row: ReportCdr) => row.tenantName ?? '-' }] : []),
    { header: 'Origem', width: 16, value: (row) => row.src ?? '-' },
    { header: 'Destino', width: 16, value: (row) => row.dst ?? '-' },
    { header: 'DID', width: 14, value: (row) => row.did ?? '-' },
    ...(internal ? [{ header: 'Tronco', width: 16, value: (row: ReportCdr) => row.trunkName ?? '-' }] : []),
    { header: 'Duração', width: 9, value: (row) => formatDuration(row.duration) },
    { header: 'Resultado', width: 22, value: (row) => resultOf(row) },
    ...(internal
        ? [
              {
                  header: 'Custo estimado',
                  width: 13,
                  value: (row: ReportCdr) => (row.estimatedCost === null ? '-' : row.estimatedCost.toFixed(4)),
              },
          ]
        : []),
]

const periodText = (meta: ReportMeta) => {
    const format = dateTimeFormat(meta.timeZone)
    return `${format.format(meta.from)} a ${format.format(meta.to)} (${meta.timeZone})`
}

// O Excel aceita 1.048.576 linhas por aba: 4 de cabeçalho, as chamadas e 1 de aviso quando passa disso.
export const XLSX_MAX_ROWS = 1_048_576 - 5

// XLSX gravado em fluxo (WorkbookWriter): a memória não cresce com o número de chamadas. Consome os lotes e devolve o
// stream que vai direto para a resposta HTTP; erro no meio do caminho derruba a conexão (o download falha, não vem arquivo truncado válido).
export const streamXlsx = (batches: AsyncIterable<ReportCdr[]>, meta: ReportMeta): Readable => {
    const out = new PassThrough()
    const workbook = new ExcelJS.stream.xlsx.WorkbookWriter({ stream: out, useStyles: true })
    const sheet = workbook.addWorksheet('Chamadas', { views: [{ state: 'frozen', ySplit: 4 }] })
    const cols = columns(meta.internal)
    sheet.columns = cols.map((column) => ({ width: column.width }))
    const format = dateTimeFormat(meta.timeZone)

    const write = async () => {
        sheet.addRow(['Chamadas (CDR)']).commit()
        sheet.addRow([`Período: ${periodText(meta)}`]).commit()
        sheet.addRow([`Gerado em ${format.format(meta.generatedAt)}`]).commit()
        const header = sheet.addRow(cols.map((column) => column.header))
        header.font = { bold: true }
        header.eachCell((cell) => {
            cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFEFEFEF' } }
        })
        header.commit()
        sheet.autoFilter = { from: { row: 4, column: 1 }, to: { row: 4, column: cols.length } }

        let written = 0
        let truncated = false
        for await (const batch of batches) {
            for (const row of batch) {
                if (written >= XLSX_MAX_ROWS) {
                    truncated = true
                    break
                }
                sheet.addRow(cols.map((column) => column.value(row, format))).commit()
                written++
            }
            if (truncated) break
            // respeita o cliente lento: espera o buffer de saída esvaziar antes do próximo lote
            if (out.writableNeedDrain) await new Promise((resolve) => out.once('drain', resolve))
        }
        if (truncated) {
            sheet
                .addRow([
                    `Limitado às ${written} chamadas mais recentes (limite de linhas do Excel). Use o CSV para o período completo.`,
                ])
                .commit()
        }
        await sheet.commit()
        await workbook.commit()
    }
    write().catch((error) => out.destroy(error instanceof Error ? error : new Error(String(error))))
    return out
}

const PAGE = { margin: 28, rowHeight: 16 }

export const buildPdf = (rows: ReportCdr[], meta: ReportMeta): Promise<Buffer> =>
    new Promise((resolve, reject) => {
        const doc = new PDFDocument({ size: 'A4', layout: 'landscape', margin: PAGE.margin })
        const chunks: Buffer[] = []
        doc.on('data', (chunk: Buffer) => chunks.push(chunk))
        doc.on('end', () => resolve(Buffer.concat(chunks)))
        doc.on('error', reject)

        const cols = columns(meta.internal)
        const usable = doc.page.width - PAGE.margin * 2
        const totalWidth = cols.reduce((sum, column) => sum + column.width, 0)
        const widths = cols.map((column) => (column.width / totalWidth) * usable)
        const format = dateTimeFormat(meta.timeZone)
        const bottom = () => doc.page.height - PAGE.margin - 14

        const drawRow = (values: string[], y: number, bold: boolean) => {
            doc.font(bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(7.5)
            let x = PAGE.margin
            values.forEach((value, index) => {
                doc.text(String(value), x + 2, y + 4, {
                    width: (widths[index] ?? 0) - 4,
                    height: 10,
                    ellipsis: true,
                    lineBreak: false,
                })
                x += widths[index] ?? 0
            })
        }
        const drawHeader = (y: number) => {
            doc.rect(PAGE.margin, y, usable, PAGE.rowHeight).fill('#efefef')
            doc.fillColor('#000')
            drawRow(
                cols.map((column) => column.header),
                y,
                true,
            )
            return y + PAGE.rowHeight
        }

        doc.font('Helvetica-Bold').fontSize(14).text('Chamadas (CDR)', PAGE.margin, PAGE.margin)
        doc.font('Helvetica').fontSize(8.5).fillColor('#444')
        doc.text(`Período: ${periodText(meta)}`)
        doc.text(`${rows.length} chamadas, gerado em ${format.format(meta.generatedAt)}`)
        doc.fillColor('#000')
        let y = drawHeader(doc.y + 8)

        rows.forEach((row, index) => {
            if (y + PAGE.rowHeight > bottom()) {
                doc.addPage()
                y = drawHeader(PAGE.margin)
            }
            if (index % 2 === 1) doc.rect(PAGE.margin, y, usable, PAGE.rowHeight).fill('#f8f8f8').fillColor('#000')
            drawRow(
                cols.map((column) => String(column.value(row, format))),
                y,
                false,
            )
            y += PAGE.rowHeight
        })

        if (meta.omitted > 0) {
            doc.font('Helvetica-Oblique').fontSize(8).fillColor('#a00')
            doc.text(
                `Mostrando as ${rows.length} chamadas mais recentes: outras ${meta.omitted} ficaram de fora. Use XLSX ou CSV para o período completo.`,
                PAGE.margin,
                Math.min(y + 8, bottom()),
                { width: usable },
            )
        }
        doc.end()
    })

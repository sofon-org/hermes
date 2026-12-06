// Relatório do CDR para leitura humana (XLSX e PDF): colunas no idioma do pedido (en ou pt-BR), nomes no lugar de ids, horário no fuso da empresa.
// O CSV continua o formato de máquina (ids e horário ISO em UTC).
import { PassThrough, type Readable } from 'node:stream'
import ExcelJS from 'exceljs'
import PDFDocument from 'pdfkit'
import type { Locale } from '../../lib/locale'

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
    locale: Locale
    timeZone: string
    from: Date
    to: Date
    generatedAt: Date
    // empresa, tronco e custo só aparecem para o provedor
    internal: boolean
    // linhas que ficaram de fora do PDF (limite de páginas); 0 = completo
    omitted: number
}

type Labels = {
    sheet: string
    title: string
    period: string
    to: string
    generatedAt: (date: string) => string
    summary: (count: number, date: string) => string
    xlsxTruncated: (written: number) => string
    pdfTruncated: (shown: number, omitted: number) => string
    direction: Record<ReportCdr['direction'], string>
    columns: Record<
        'startedAt' | 'direction' | 'tenant' | 'src' | 'dst' | 'did' | 'trunk' | 'duration' | 'result' | 'cost',
        string
    >
    answered: string
    failure: (reason: string) => string
    failureSip: (code: number) => string
    reasons: Record<string, string>
}

const LABELS: Record<Locale, Labels> = {
    en: {
        sheet: 'Calls',
        title: 'Calls (CDR)',
        period: 'Period',
        to: 'to',
        generatedAt: (date) => `Generated at ${date}`,
        summary: (count, date) => `${count} calls, generated at ${date}`,
        xlsxTruncated: (written) =>
            `Limited to the ${written} most recent calls (Excel row limit). Use the CSV for the full period.`,
        pdfTruncated: (shown, omitted) =>
            `Showing the ${shown} most recent calls: ${omitted} more were left out. Use XLSX or CSV for the full period.`,
        direction: { outbound: 'Outbound', inbound: 'Inbound', internal: 'Internal' },
        columns: {
            startedAt: 'Date and time',
            direction: 'Direction',
            tenant: 'Company',
            src: 'From',
            dst: 'To',
            did: 'DID',
            trunk: 'Trunk',
            duration: 'Duration',
            result: 'Result',
            cost: 'Estimated cost',
        },
        answered: 'Answered',
        failure: (reason) => `Failed: ${reason}`,
        failureSip: (code) => `Failed (SIP ${code})`,
        reasons: {
            '480/20': 'Account offline',
            '486/17': 'Busy',
            '404/1': 'Number does not exist',
            '403/21': 'Blocked',
            '503/34': 'Channel limit',
            '503/38': 'Carriers failed',
        },
    },
    'pt-BR': {
        sheet: 'Chamadas',
        title: 'Chamadas (CDR)',
        period: 'Período',
        to: 'a',
        generatedAt: (date) => `Gerado em ${date}`,
        summary: (count, date) => `${count} chamadas, gerado em ${date}`,
        xlsxTruncated: (written) =>
            `Limitado às ${written} chamadas mais recentes (limite de linhas do Excel). Use o CSV para o período completo.`,
        pdfTruncated: (shown, omitted) =>
            `Mostrando as ${shown} chamadas mais recentes: outras ${omitted} ficaram de fora. Use XLSX ou CSV para o período completo.`,
        direction: { outbound: 'Saída', inbound: 'Entrada', internal: 'Interna' },
        columns: {
            startedAt: 'Data e hora',
            direction: 'Direção',
            tenant: 'Empresa',
            src: 'Origem',
            dst: 'Destino',
            did: 'DID',
            trunk: 'Tronco',
            duration: 'Duração',
            result: 'Resultado',
            cost: 'Custo estimado',
        },
        answered: 'Atendida',
        failure: (reason) => `Falha: ${reason}`,
        failureSip: (code) => `Falha (SIP ${code})`,
        reasons: {
            '480/20': 'Conta offline',
            '486/17': 'Ocupado',
            '404/1': 'Número inexistente',
            '403/21': 'Bloqueado',
            '503/34': 'Limite de canais',
            '503/38': 'Operadoras falharam',
        },
    },
}

export const resultOf = (row: Pick<ReportCdr, 'answered' | 'sipCode' | 'q850Cause'>, locale: Locale = 'en') => {
    const labels = LABELS[locale]
    if (row.answered) return labels.answered
    const reason = row.q850Cause === null ? null : labels.reasons[`${row.sipCode}/${row.q850Cause}`]
    return reason ? labels.failure(reason) : labels.failureSip(row.sipCode)
}

export const formatDuration = (seconds: number) =>
    `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`

const dateTimeFormat = (timeZone: string, locale: Locale) =>
    new Intl.DateTimeFormat(locale === 'pt-BR' ? 'pt-BR' : 'en-US', {
        timeZone,
        dateStyle: 'short',
        timeStyle: 'medium',
    })

type Column = { header: string; width: number; value: (row: ReportCdr, format: Intl.DateTimeFormat) => string | number }

const columns = (internal: boolean, locale: Locale): Column[] => {
    const { columns: names, direction } = LABELS[locale]
    return [
        { header: names.startedAt, width: 17, value: (row, format) => format.format(row.startedAt) },
        { header: names.direction, width: 9, value: (row) => direction[row.direction] },
        ...(internal ? [{ header: names.tenant, width: 20, value: (row: ReportCdr) => row.tenantName ?? '-' }] : []),
        { header: names.src, width: 16, value: (row) => row.src ?? '-' },
        { header: names.dst, width: 16, value: (row) => row.dst ?? '-' },
        { header: names.did, width: 14, value: (row) => row.did ?? '-' },
        ...(internal ? [{ header: names.trunk, width: 16, value: (row: ReportCdr) => row.trunkName ?? '-' }] : []),
        { header: names.duration, width: 9, value: (row) => formatDuration(row.duration) },
        { header: names.result, width: 22, value: (row) => resultOf(row, locale) },
        ...(internal
            ? [
                  {
                      header: names.cost,
                      width: 13,
                      value: (row: ReportCdr) => (row.estimatedCost === null ? '-' : row.estimatedCost.toFixed(4)),
                  },
              ]
            : []),
    ]
}

const periodText = (meta: ReportMeta) => {
    const format = dateTimeFormat(meta.timeZone, meta.locale)
    return `${format.format(meta.from)} ${LABELS[meta.locale].to} ${format.format(meta.to)} (${meta.timeZone})`
}

// O Excel aceita 1.048.576 linhas por aba: 4 de cabeçalho, as chamadas e 1 de aviso quando passa disso.
export const XLSX_MAX_ROWS = 1_048_576 - 5

// XLSX gravado em fluxo (WorkbookWriter): a memória não cresce com o número de chamadas. Consome os lotes e devolve o
// stream que vai direto para a resposta HTTP; erro no meio do caminho derruba a conexão (o download falha, não vem arquivo truncado válido).
export const streamXlsx = (batches: AsyncIterable<ReportCdr[]>, meta: ReportMeta): Readable => {
    const out = new PassThrough()
    const workbook = new ExcelJS.stream.xlsx.WorkbookWriter({ stream: out, useStyles: true })
    const labels = LABELS[meta.locale]
    const sheet = workbook.addWorksheet(labels.sheet, { views: [{ state: 'frozen', ySplit: 4 }] })
    const cols = columns(meta.internal, meta.locale)
    sheet.columns = cols.map((column) => ({ width: column.width }))
    const format = dateTimeFormat(meta.timeZone, meta.locale)

    const write = async () => {
        sheet.addRow([labels.title]).commit()
        sheet.addRow([`${labels.period}: ${periodText(meta)}`]).commit()
        sheet.addRow([labels.generatedAt(format.format(meta.generatedAt))]).commit()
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
            sheet.addRow([labels.xlsxTruncated(written)]).commit()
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

        const labels = LABELS[meta.locale]
        const cols = columns(meta.internal, meta.locale)
        const usable = doc.page.width - PAGE.margin * 2
        const totalWidth = cols.reduce((sum, column) => sum + column.width, 0)
        const widths = cols.map((column) => (column.width / totalWidth) * usable)
        const format = dateTimeFormat(meta.timeZone, meta.locale)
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

        doc.font('Helvetica-Bold').fontSize(14).text(labels.title, PAGE.margin, PAGE.margin)
        doc.font('Helvetica').fontSize(8.5).fillColor('#444')
        doc.text(`${labels.period}: ${periodText(meta)}`)
        doc.text(labels.summary(rows.length, format.format(meta.generatedAt)))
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
            doc.text(labels.pdfTruncated(rows.length, meta.omitted), PAGE.margin, Math.min(y + 8, bottom()), {
                width: usable,
            })
        }
        doc.end()
    })

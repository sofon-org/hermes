// Gera o modelo de tarifas do Brasil (fixos e móveis de todos os DDDs) em XLSX e CSV, no padrão do importador de Tarifas.
// Os valores são de exemplo (custo 0,045 fixo e 0,089 móvel, 30/6): ajuste ao contrato da operadora antes de importar.
// Uso: cd backend && bun scripts/gen-brazil-rates.ts
import ExcelJS from "exceljs"

const DDDS = [
    11, 12, 13, 14, 15, 16, 17, 18, 19, 21, 22, 24, 27, 28, 31, 32, 33, 34, 35, 37, 38, 41, 42, 43, 44, 45, 46, 47, 48,
    49, 51, 53, 54, 55, 61, 62, 63, 64, 65, 66, 67, 68, 69, 71, 73, 74, 75, 77, 79, 81, 82, 83, 84, 85, 86, 87, 88, 89,
    91, 92, 93, 94, 95, 96, 97, 98, 99,
]
const FIXED = { cost: 0.045, increment: 6, minimum: 30, fee: 0 }
const MOBILE = { cost: 0.089, increment: 6, minimum: 30, fee: 0 }

// fixo = 55 + DDD; móvel = 55 + DDD + 9 (o prefixo mais longo vence na tarifação)
const rows = DDDS.flatMap((ddd) => [
    { prefix: `55${ddd}`, ...FIXED },
    { prefix: `55${ddd}9`, ...MOBILE },
])
const header = ["prefixo", "custo", "incremento", "minimo", "taxa"]

const workbook = new ExcelJS.Workbook()
const sheet = workbook.addWorksheet("Tarifas")
sheet.columns = header.map((key, i) => ({ header: key, key, width: i === 0 ? 14 : 12 }))
sheet.getRow(1).font = { bold: true }
sheet.views = [{ state: "frozen", ySplit: 1 }]
for (const r of rows) {
    const row = sheet.addRow([r.prefix, r.cost, r.increment, r.minimum, r.fee])
    row.getCell(1).numFmt = "@"
    row.getCell(2).numFmt = "0.0000"
    row.getCell(5).numFmt = "0.0000"
}
const out = new URL("../../frontend/public/modelos/", import.meta.url).pathname
await workbook.xlsx.writeFile(`${out}tarifas-brasil.xlsx`)

const fmt = (n: number) => String(n).replace(".", ",")
const csv = [header.join(";"), ...rows.map((r) => [r.prefix, fmt(r.cost), r.increment, r.minimum, fmt(r.fee)].join(";"))]
await Bun.write(`${out}tarifas-brasil.csv`, `${csv.join("\n")}\n`)
console.log(`${rows.length} tarifas em ${out}`)

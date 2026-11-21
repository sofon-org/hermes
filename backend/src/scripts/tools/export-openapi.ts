// Exporta o contrato OpenAPI para openapi.json (o frontend gera os tipos dele, ver `api:types` no frontend).
// Monta o app sem abrir porta. Só roda fora de produção, porque o Swagger só é registrado fora dela.
import { writeFile } from 'node:fs/promises'
import { buildApp } from '../../server'

const OUTPUT = new URL('../../../openapi.json', import.meta.url)

const app = await buildApp()
await app.ready()
await writeFile(OUTPUT, `${JSON.stringify(app.swagger(), null, 2)}\n`)
await app.close()
console.log(`openapi.json gerado em ${OUTPUT.pathname}`)
// as conexões de Redis e banco abertas no import mantêm o processo vivo
process.exit(0)

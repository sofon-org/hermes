// IXC falso para testar a sincronização (fase 7) sem o IXC de verdade. Mesmo protocolo do cliente: POST em
// /webservice/v1/cliente_contrato com Basic e `ixcsoft: listar`. Estado dos contratos trocado por PUT /__contracts.
// Uso: IXC_TOKEN=1:abc bun scripts/fake-ixc.ts [porta]
//   curl -X PUT localhost:8765/__contracts -d '{"1001":{"status":"A","status_internet":"FA"}}'
const port = Number(process.argv[2] ?? 8765)
const expected = `Basic ${Buffer.from(process.env.IXC_TOKEN ?? '1:abc').toString('base64')}`
let contracts: Record<string, { status: string; status_internet: string }> = {}

Bun.serve({
    port,
    async fetch(req) {
        const url = new URL(req.url)
        if (req.method === 'PUT' && url.pathname === '/__contracts') {
            contracts = { ...contracts, ...((await req.json()) as typeof contracts) }
            return Response.json({ ok: true, contracts })
        }
        if (url.pathname !== '/webservice/v1/cliente_contrato') return new Response('not found', { status: 404 })
        if (req.headers.get('authorization') !== expected) return Response.json({ type: 'error', message: 'token inválido' }, { status: 401 })
        if (req.headers.get('ixcsoft') !== 'listar') return Response.json({ type: 'error', message: 'faltou ixcsoft: listar' }, { status: 400 })
        const { query } = (await req.json()) as { query: string }
        const contract = contracts[query]
        return Response.json({ page: '1', total: contract ? 1 : 0, registros: contract ? [{ id: query, ...contract }] : [] })
    },
})
console.log(`IXC falso em http://127.0.0.1:${port}`)

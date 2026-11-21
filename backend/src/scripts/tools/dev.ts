// Dev: sobe a API e o worker juntos num terminal só (`bun run dev`). A API com --watch; o worker sem, porque o `bun --watch`
// não encerra quando o processo sai com erro, então o reload por mudança de arquivo e o reinício são feitos aqui.
import { watch } from 'node:fs'
import type { Subprocess } from 'bun'

const RESTART_DELAY_MS = 2000

let stopping = false
const children = new Set<Subprocess>()
let worker: Subprocess | undefined

const shutdown = async (code: number) => {
    if (stopping) return
    stopping = true
    for (const child of children) child.kill('SIGTERM')
    await Promise.all([...children].map((child) => child.exited))
    process.exit(code)
}

// A API caindo derruba tudo (o erro de boot aparece e o terminal para); o worker caindo só reinicia.
const run = (name: string, entry: string, restart: boolean) => {
    const args = restart ? ['bun', entry] : ['bun', 'run', '--watch', entry]
    const child = Bun.spawn(args, { stdio: ['inherit', 'inherit', 'inherit'] })
    children.add(child)
    if (restart) worker = child
    void child.exited.then((code) => {
        children.delete(child)
        if (stopping) return
        if (!restart) {
            console.error(`✖ [dev] ${name} saiu (código ${code}), encerrando`)
            void shutdown(code || 1)
            return
        }
        console.error(`✖ [dev] ${name} saiu (código ${code}), reiniciando em ${RESTART_DELAY_MS / 1000} s`)
        setTimeout(() => {
            if (!stopping) run(name, entry, restart)
        }, RESTART_DELAY_MS)
    })
}

for (const signal of ['SIGINT', 'SIGTERM'] as const) process.on(signal, () => void shutdown(0))

run('api', 'src/server.ts', false)
run('worker', 'src/worker.ts', true)

let reloadTimer: ReturnType<typeof setTimeout> | undefined
watch('src', { recursive: true }, (_event, file) => {
    if (!file || file.includes('__tests__') || !/\.ts$/.test(file)) return
    clearTimeout(reloadTimer)
    reloadTimer = setTimeout(() => worker?.kill('SIGTERM'), 200)
})

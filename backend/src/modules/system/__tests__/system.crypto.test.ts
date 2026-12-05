// Cifra do backup: ida e volta, senha errada e arquivo adulterado.
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { createWriteStream } from 'node:fs'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { AppError } from '../../../lib/errors'
import { createEncryptStream, decryptFile } from '../system.crypto'

let dir: string
beforeAll(async () => {
    dir = await mkdtemp(join(tmpdir(), 'hermes-crypto-test-'))
})
afterAll(() => rm(dir, { recursive: true, force: true }))

const encryptTo = async (data: Buffer, password: string, file: string) => {
    await pipeline(Readable.from([data]), await createEncryptStream(password), createWriteStream(file))
}

describe('cifra do backup', () => {
    const data = Buffer.from('conteúdo do pg_dump '.repeat(5000))

    test('cifra e decifra de volta, e o arquivo cifrado não contém o texto original', async () => {
        const enc = join(dir, 'a.hbk')
        const out = join(dir, 'a.dump')
        await encryptTo(data, 'senha-bem-longa-123', enc)
        expect((await readFile(enc)).includes(Buffer.from('pg_dump'))).toBe(false)
        await decryptFile(enc, out, 'senha-bem-longa-123')
        expect((await readFile(out)).equals(data)).toBe(true)
    })

    test('senha errada vira erro 400', async () => {
        const enc = join(dir, 'b.hbk')
        await encryptTo(data, 'senha-bem-longa-123', enc)
        const error = await decryptFile(enc, join(dir, 'b.dump'), 'outra-senha-errada').catch((e) => e)
        expect(error).toBeInstanceOf(AppError)
        expect((error as AppError).statusCode).toBe(400)
    })

    test('arquivo adulterado ou truncado é recusado', async () => {
        const enc = join(dir, 'c.hbk')
        await encryptTo(data, 'senha-bem-longa-123', enc)
        const bytes = await readFile(enc)
        bytes[100] = (bytes[100] ?? 0) ^ 0xff
        await writeFile(enc, bytes)
        await expect(decryptFile(enc, join(dir, 'c.dump'), 'senha-bem-longa-123')).rejects.toBeInstanceOf(AppError)
        await writeFile(enc, Buffer.from('curto'))
        await expect(decryptFile(enc, join(dir, 'd.dump'), 'senha-bem-longa-123')).rejects.toBeInstanceOf(AppError)
    })

    test('backup vazio também faz a viagem', async () => {
        const enc = join(dir, 'e.hbk')
        const out = join(dir, 'e.dump')
        await encryptTo(Buffer.alloc(0), 'senha-bem-longa-123', enc)
        await decryptFile(enc, out, 'senha-bem-longa-123')
        expect((await readFile(out)).length).toBe(0)
    })
})

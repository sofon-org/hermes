// Cifra do arquivo de backup: AES-256-GCM com chave derivada da senha (scrypt). Formato:
//   "HRMSBK01" (8) | salt (16) | iv (12) | texto cifrado | tag de autenticação (16)
// A tag fica no fim, então só dá para confirmar que o arquivo é íntegro e a senha certa depois de ler tudo: a importação
// decifra para um arquivo temporário e só restaura depois disso.
import { createCipheriv, createDecipheriv, randomBytes, scrypt } from 'node:crypto'
import { createReadStream, createWriteStream } from 'node:fs'
import { stat, writeFile } from 'node:fs/promises'
import { Transform } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { AppError } from '../../lib/errors'

const MAGIC = Buffer.from('HRMSBK01')
const SALT_BYTES = 16
const IV_BYTES = 12
const TAG_BYTES = 16
export const HEADER_BYTES = MAGIC.length + SALT_BYTES + IV_BYTES
const SCRYPT = { N: 2 ** 15, r: 8, p: 1, maxmem: 128 * 1024 * 1024 }

const deriveKey = (password: string, salt: Buffer) =>
    new Promise<Buffer>((resolve, reject) => {
        scrypt(password, salt, 32, SCRYPT, (error, key) => (error ? reject(error) : resolve(key)))
    })

// Transform que cifra o que passa e escreve o cabeçalho no começo e a tag no fim.
export const createEncryptStream = async (password: string) => {
    const salt = randomBytes(SALT_BYTES)
    const iv = randomBytes(IV_BYTES)
    const cipher = createCipheriv('aes-256-gcm', await deriveKey(password, salt), iv)
    let headerSent = false
    return new Transform({
        transform(chunk: Buffer, _encoding, callback) {
            if (!headerSent) {
                headerSent = true
                this.push(Buffer.concat([MAGIC, salt, iv]))
            }
            callback(null, cipher.update(chunk))
        },
        flush(callback) {
            if (!headerSent) this.push(Buffer.concat([MAGIC, salt, iv]))
            this.push(cipher.final())
            this.push(cipher.getAuthTag())
            callback()
        },
    })
}

const BAD_FILE = 'Arquivo de backup inválido, corrompido ou senha incorreta'

// Decifra `source` para `target` (arquivo temporário). Senha errada ou arquivo alterado: erro 400, nada de útil sai.
export const decryptFile = async (source: string, target: string, password: string) => {
    const { size } = await stat(source)
    if (size < HEADER_BYTES + TAG_BYTES) throw new AppError(BAD_FILE, 400)
    const readRange = (start: number, end: number) =>
        new Promise<Buffer>((resolve, reject) => {
            const chunks: Buffer[] = []
            createReadStream(source, { start, end })
                .on('data', (chunk) => chunks.push(chunk as Buffer))
                .on('end', () => resolve(Buffer.concat(chunks)))
                .on('error', reject)
        })
    const header = await readRange(0, HEADER_BYTES - 1)
    if (!header.subarray(0, MAGIC.length).equals(MAGIC)) throw new AppError(BAD_FILE, 400)
    const salt = header.subarray(MAGIC.length, MAGIC.length + SALT_BYTES)
    const iv = header.subarray(MAGIC.length + SALT_BYTES)
    const tag = await readRange(size - TAG_BYTES, size - 1)
    const decipher = createDecipheriv('aes-256-gcm', await deriveKey(password, salt), iv)
    decipher.setAuthTag(tag)
    try {
        if (size === HEADER_BYTES + TAG_BYTES) {
            // conteúdo vazio: não há texto cifrado para ler, só a tag a conferir
            decipher.final()
            await writeFile(target, '')
            return
        }
        await pipeline(
            createReadStream(source, { start: HEADER_BYTES, end: size - TAG_BYTES - 1 }),
            decipher,
            createWriteStream(target),
        )
    } catch (error) {
        throw new AppError(BAD_FILE, 400, { cause: error })
    }
}

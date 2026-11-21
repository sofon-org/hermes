// Hash de senha com o argon2id nativo do Bun (sal e parâmetros vão dentro do próprio hash, formato PHC).
// Senha nunca é cifrada de forma reversível nem registrada em log.

// Em `bun test` (NODE_ENV=test) usa o custo mínimo do argon2id: com o padrão cada hash leva ~130ms e a suíte de auth e
// users fazia dezenas deles. O custo vai dentro do hash, então verifyPassword funciona igual nos dois casos.
// Lido a cada hash (não congelado no import), igual ao env.ts: um teste que muda NODE_ENV antes de usar já vale.
const costOptions = () => (process.env.NODE_ENV === 'test' ? { memoryCost: 8, timeCost: 1 } : {})

export const hashPassword = (plain: string) => Bun.password.hash(plain, { algorithm: 'argon2id', ...costOptions() })

export const verifyPassword = (plain: string, hash: string) => Bun.password.verify(plain, hash)

// Senha gerada para usuário novo: 16 caracteres do CSPRNG, sem símbolos que se confundem (0/O, 1/l/I).
const PASSWORD_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789'
const PASSWORD_LENGTH = 16
// maior múltiplo do alfabeto que cabe em um byte: descartar o resto evita viés no sorteio.
const PASSWORD_LIMIT = 256 - (256 % PASSWORD_ALPHABET.length)

export const generatePassword = () => {
    let out = ''
    while (out.length < PASSWORD_LENGTH) {
        for (const byte of crypto.getRandomValues(new Uint8Array(PASSWORD_LENGTH))) {
            if (byte < PASSWORD_LIMIT && out.length < PASSWORD_LENGTH) {
                out += PASSWORD_ALPHABET[byte % PASSWORD_ALPHABET.length]
            }
        }
    }
    return out
}

// Hash descartável para gastar o mesmo tempo quando o usuário não existe: sem isso a resposta do login ficaria mais
// rápida para usuário inexistente e daria para descobrir quais usernames existem medindo o tempo.
let dummyHash: Promise<string> | undefined
export const getDummyHash = () => {
    dummyHash ??= hashPassword('dummy-password-for-timing')
    return dummyHash
}

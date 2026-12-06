// Hash de senha com o argon2id nativo do Bun (sal e parâmetros vão dentro do próprio hash, formato PHC).
// Senha nunca é cifrada de forma reversível nem registrada em log.

// Em `bun test` (NODE_ENV=test) usa o custo mínimo do argon2id: com o padrão cada hash leva ~130ms e a suíte de auth e
// users fazia dezenas deles. O custo vai dentro do hash, então verifyPassword funciona igual nos dois casos.
// Lido a cada hash (não congelado no import), igual ao env.ts: um teste que muda NODE_ENV antes de usar já vale.
const costOptions = () => (process.env.NODE_ENV === 'test' ? { memoryCost: 8, timeCost: 1 } : {})

export const hashPassword = (plain: string) => Bun.password.hash(plain, { algorithm: 'argon2id', ...costOptions() })

export const verifyPassword = (plain: string, hash: string) => Bun.password.verify(plain, hash)

// Senha gerada pela API (usuário novo e reset): 16 caracteres do CSPRNG, sem símbolos que se confundem (0/O, 1/l/I) e
// sempre com minúscula, maiúscula, número e um especial. Os especiais são os comuns que não quebram URL, shell, CSV nem
// HTML (sem aspas, barras, espaço, $, &, %, < >, ; e :).
const LOWER = 'abcdefghijkmnpqrstuvwxyz'
const UPPER = 'ABCDEFGHJKLMNPQRSTUVWXYZ'
const DIGITS = '23456789'
const SPECIAL = '!@#*-_=+?'
const ALL = LOWER + UPPER + DIGITS + SPECIAL
const PASSWORD_LENGTH = 16

// inteiro uniforme em [0, max): descarta o resto do byte para não viciar o sorteio.
const randomIndex = (max: number) => {
    const limit = 256 - (256 % max)
    for (;;) {
        const [byte = 0] = crypto.getRandomValues(new Uint8Array(1))
        if (byte < limit) return byte % max
    }
}
const pick = (alphabet: string) => alphabet.charAt(randomIndex(alphabet.length))

export const generatePassword = () => {
    const chars = [pick(LOWER), pick(UPPER), pick(DIGITS), pick(SPECIAL)]
    while (chars.length < PASSWORD_LENGTH) chars.push(pick(ALL))
    // Fisher-Yates: sem isso os quatro primeiros seriam sempre minúscula, maiúscula, número e especial
    for (let i = chars.length - 1; i > 0; i--) {
        const j = randomIndex(i + 1)
        const tmp = chars[i] as string
        chars[i] = chars[j] as string
        chars[j] = tmp
    }
    return chars.join('')
}

// Hash descartável para gastar o mesmo tempo quando o usuário não existe: sem isso a resposta do login ficaria mais
// rápida para usuário inexistente e daria para descobrir quais usernames existem medindo o tempo.
let dummyHash: Promise<string> | undefined
export const getDummyHash = () => {
    dummyHash ??= hashPassword('dummy-password-for-timing')
    return dummyHash
}

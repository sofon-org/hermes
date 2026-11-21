// JWT de sessão (HS256, jose). Dois tipos: `access` (curto, vai em toda requisição) e `refresh` (longo, só renova o par).
// Os dois levam `jti` (id único do token, controlado no Redis, ver modules/auth/auth.cache.ts) e `fid` (família: todos os
// tokens de uma mesma sessão de login, para derrubar a sessão inteira se um refresh for reutilizado).
import { createId } from '@paralleldrive/cuid2'
import { jwtVerify, SignJWT } from 'jose'
import { env } from '../env'

export type TokenType = 'access' | 'refresh'

export interface TokenClaims {
    userId: string
    jti: string
    familyId: string
    type: TokenType
    // epoch em segundos
    expiresAt: number
    // emissão em ms (claim `ims`), compara com a marca de "derrubar todas as sessões" do usuário
    issuedAtMs: number
}

const ISSUER = 'hermes'

const getSecret = () => Buffer.from(env.JWT_SECRET, 'base64')

export const getTokenTtl = (type: TokenType) =>
    type === 'access' ? env.ACCESS_TOKEN_TTL_SECONDS : env.REFRESH_TOKEN_TTL_SECONDS

export const signToken = async (input: { type: TokenType; userId: string; familyId: string }) => {
    const jti = createId()
    const ttl = getTokenTtl(input.type)
    const token = await new SignJWT({ type: input.type, fid: input.familyId, ims: Date.now() })
        .setProtectedHeader({ alg: 'HS256' })
        .setSubject(input.userId)
        .setJti(jti)
        .setIssuer(ISSUER)
        .setIssuedAt()
        .setExpirationTime(`${ttl}s`)
        .sign(getSecret())
    return { token, jti, ttl }
}

// Devolve null para qualquer problema (assinatura, expirado, tipo errado, claim faltando), quem chama só precisa saber
// que o token não vale, o motivo não deve vazar para o cliente.
export const verifyToken = async (token: string, expected: TokenType): Promise<TokenClaims | null> => {
    try {
        const { payload } = await jwtVerify(token, getSecret(), { issuer: ISSUER, algorithms: ['HS256'] })
        const { sub, jti, exp, type, fid, ims, iat } = payload as Record<string, unknown>
        if (type !== expected) return null
        if (typeof sub !== 'string' || typeof jti !== 'string' || typeof fid !== 'string' || typeof exp !== 'number') {
            return null
        }
        // token emitido antes do `ims` existir cai no iat (segundos)
        const issuedAtMs = typeof ims === 'number' ? ims : typeof iat === 'number' ? iat * 1000 : 0
        return { userId: sub, jti, familyId: fid, type: expected, expiresAt: exp, issuedAtMs }
    } catch {
        return null
    }
}

// Regras de telefonia compartilhadas: número E.164 sem "+", prefixo de rota, HA1 do digest SIP e domínio SIP.
import { z } from 'zod'

// E.164 sem o "+" (ex: 5511912345678): DIDs e números normalizados são guardados assim.
export const e164Schema = z
    .string()
    .trim()
    .transform((value) => value.replace(/^\+/, ''))
    .pipe(z.string().regex(/^[1-9]\d{7,14}$/, 'validation.e164_invalid'))

// Prefixo de rota ou bloqueio: só dígitos do E.164 sem "+" (vazio = qualquer número, só na rota padrão).
export const prefixSchema = z
    .string()
    .trim()
    .regex(/^\d{0,32}$/, 'validation.prefix_digits')

// Usuário SIP: letras, dígitos e . _ - (sem @, espaço ou caractere que quebre a URI).
export const sipUsernameSchema = z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9._-]{2,64}$/, 'validation.sip_user_invalid')

export const sipDomainSchema = z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^(?=.{4,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/, 'validation.sip_domain_invalid')

export const ipSchema = z.union([z.ipv4(), z.ipv6()])

// HA1 do digest SIP: md5("usuário:realm:senha"). É o que o Kamailio confere, a senha nunca fica no banco.
export const computeHa1 = (username: string, realm: string, password: string) =>
    new Bun.CryptoHasher('md5').update(`${username}:${realm}:${password}`).digest('hex')

// Inputs do módulo de tarifas. Prefixo só com dígitos (E.164 sem "+"), custo e taxa de discagem com até 6 casas,
// mínimo de 0 a 3600 s (0 = sem mínimo), incremento de 1 a 3600 s.
import { z } from 'zod'
import { idSchema, paginationQuery } from '../../../schemas/responses'
import { MAX_PREFIX_LENGTH } from '../trunk-rates.cost'

export const MAX_IMPORT_ROWS = 10_000
export const MAX_COST_PER_MINUTE = 999_999.999999

const prefix = z
    .string()
    .trim()
    .transform((value) => value.replace(/^\+/, ''))
    .pipe(
        z
            .string()
            .regex(new RegExp(`^\\d{1,${MAX_PREFIX_LENGTH}}$`), `Prefixo deve ter de 1 a ${MAX_PREFIX_LENGTH} dígitos`),
    )

const money = (label: string) =>
    z
        .number()
        .min(0, `${label} não pode ser negativo`)
        .max(MAX_COST_PER_MINUTE, `${label} alto demais`)
        .refine(
            (value) => Math.abs(value * 1e6 - Math.round(value * 1e6)) < 1e-6,
            `${label} aceita até 6 casas decimais`,
        )

const costPerMinute = money('Custo')
const connectionFee = money('Taxa')
const minSeconds = z.number().int().min(0).max(3600)

const incrementSeconds = z.number().int().min(1).max(3600)

const fields = {
    prefix,
    costPerMinute,
    connectionFee: connectionFee.default(0),
    minSeconds: minSeconds.default(0),
    incrementSeconds: incrementSeconds.default(1),
}

export const createTrunkRateSchema = z.strictObject(fields)

// Edição nunca reaproveita o default do create: no Zod 4 ele valeria dentro do .partial() e o PATCH apagaria o valor.
export const updateTrunkRateSchema = z
    .strictObject({ prefix, costPerMinute, connectionFee, minSeconds, incrementSeconds })
    .partial()
    .refine((input) => Object.keys(input).length > 0, 'Informe ao menos um campo para atualizar')

export const trunkRateParamsSchema = z.object({ trunkId: idSchema })
export const trunkRateIdParamsSchema = z.object({ trunkId: idSchema, id: idSchema })

export const listTrunkRatesQuerySchema = z.object({
    ...paginationQuery,
    // busca por prefixo (começa com os dígitos informados)
    search: z
        .string()
        .trim()
        .regex(/^\d{0,32}$/, 'Busca por prefixo aceita só dígitos')
        .optional(),
})

// A linha chega solta (o painel lê o CSV e manda como veio): só o formato do corpo é checado aqui, o conteúdo de cada
// linha é validado no service para recusar a linha ruim sem derrubar o arquivo inteiro.
export const importRowSchema = z.object({
    prefix: z.union([z.string(), z.number()]),
    costPerMinute: z.union([z.number(), z.string()]),
    incrementSeconds: z.union([z.number(), z.string()]).optional(),
    // colunas novas do CSV (prefixo;custo;incremento;minimo;taxa): opcionais, o formato antigo de 3 colunas segue valendo
    minSeconds: z.union([z.number(), z.string()]).optional(),
    connectionFee: z.union([z.number(), z.string()]).optional(),
})

export const importTrunkRatesSchema = z.strictObject({
    rows: z.array(importRowSchema).min(1).max(MAX_IMPORT_ROWS),
    // merge: cria e atualiza, não apaga nada. replace: o arquivo vira a tabela do tronco (o que não está nele é apagado).
    mode: z.enum(['merge', 'replace']),
})

export type CreateTrunkRateInput = z.infer<typeof createTrunkRateSchema>
export type UpdateTrunkRateInput = z.infer<typeof updateTrunkRateSchema>
export type ListTrunkRatesQuery = z.infer<typeof listTrunkRatesQuerySchema>
export type ImportTrunkRatesInput = z.infer<typeof importTrunkRatesSchema>
export type ImportRow = z.infer<typeof importRowSchema>

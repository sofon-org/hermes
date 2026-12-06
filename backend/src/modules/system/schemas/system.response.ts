// Respostas do módulo system.
import { z } from 'zod'

export const StatusResponse = z.object({
    success: z.literal(true),
    message: z.string(),
    status: z.object({ empty: z.boolean(), busy: z.boolean() }),
})

export const ImportResponse = z.object({
    success: z.literal(true),
    message: z.string(),
    // false = restaurou, mas as migrations pendentes falharam (rode `bun run db:migrate`)
    migrated: z.boolean(),
})

export const SettingsResponse = z.object({
    success: z.literal(true),
    message: z.string(),
    settings: z.object({
        // domínio base dos tenants (ex: voip.seudominio.com.br); nulo antes do bootstrap
        sipBaseDomain: z.string().nullable(),
        // plano de rotas sugerido para tenants novos
        defaultRoutePlanId: z.string().nullable(),
    }),
})

export const VersionResponse = z.object({
    success: z.literal(true),
    message: z.string(),
    version: z.object({
        // version do package.json da imagem em execução
        current: z.string(),
        // version da main no GitHub; nulo se a consulta falhou (o painel só não mostra o aviso)
        latest: z.string().nullable(),
        updateAvailable: z.boolean(),
    }),
})

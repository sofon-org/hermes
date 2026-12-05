// Controllers do backup do sistema.
import type { Readable } from 'node:stream'
import { AppError, withErrorHandling } from '../../lib/errors'
import { logger } from '../../lib/logging/logger'
import { exportBodySchema, MIN_BACKUP_PASSWORD, updateSettingsSchema } from './schemas/system.schema'
import * as SystemBackup from './system.backup'
import * as SystemSettings from './system.settings'

export const status = withErrorHandling(async (_req, reply) =>
    reply.send({ success: true, message: 'Situação do sistema', status: await SystemBackup.getStatus() }),
)

export const exportSystem = withErrorHandling(async (req, reply) => {
    const { password } = exportBodySchema.parse(req.body)
    const stream = await SystemBackup.createExportStream(password)
    const stamp = new Date().toISOString().replace(/[-:]/g, '').slice(0, 13).replace('T', '-')
    logger.warn({ event: 'system.export_started', userId: req.user?.id })
    return reply
        .header('content-type', 'application/octet-stream')
        .header('content-disposition', `attachment; filename="hermes-${stamp}.hbk"`)
        .send(stream)
})

// Corpo cru (application/octet-stream) para não carregar o backup inteiro na memória; a senha vai no header.
export const importSystem = withErrorHandling(async (req, reply) => {
    const password = req.headers['x-backup-password']
    if (typeof password !== 'string' || password.length < MIN_BACKUP_PASSWORD) {
        throw new AppError(
            `Informe a senha do backup (header x-backup-password, mínimo ${MIN_BACKUP_PASSWORD} caracteres)`,
            400,
        )
    }
    logger.warn({ event: 'system.import_started', userId: req.user?.id })
    const { migrated } = await SystemBackup.importBackup(req.body as Readable, password)
    return reply.send({
        success: true,
        message: migrated
            ? 'Backup restaurado. Entre de novo e rode o kamailio-role.sql no banco para devolver as permissões do Kamailio.'
            : 'Backup restaurado, mas as migrations pendentes falharam: rode `bun run db:migrate`.',
        migrated,
    })
})

export const getSettings = withErrorHandling(async (_req, reply) =>
    reply.send({ success: true, message: 'Configurações do servidor', settings: await SystemSettings.getSettings() }),
)

export const updateSettings = withErrorHandling(async (req, reply) =>
    reply.send({
        success: true,
        message: 'Configurações atualizadas',
        settings: await SystemSettings.updateSettings(updateSettingsSchema.parse(req.body)),
    }),
)

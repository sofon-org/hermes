// Rotas do backup do sistema (/system). Só super_admin: o arquivo leva o banco inteiro, com hashes de senha e segredos.
import type { FastifyInstance } from 'fastify'
import { responses, cookieSecurity as security } from '../../schemas/responses'
import { superAdminOnly } from '../auth/auth.middleware'
import { ImportResponse, SettingsResponse, StatusResponse, VersionResponse } from './schemas/system.response'
import { exportBodySchema, updateSettingsSchema } from './schemas/system.schema'
import * as SystemController from './system.controller'

const tags = ['System']
// teto do upload do backup (a imagem do CDR de 24 meses pode ser grande): 20 GB
const IMPORT_LIMIT = 20 * 1024 ** 3

export async function systemRoutes(router: FastifyInstance) {
    // o corpo do import passa direto como stream, sem o parser de JSON
    router.addContentTypeParser('application/octet-stream', (_req, payload, done) => done(null, payload))

    router.get(
        '/status',
        {
            onRequest: superAdminOnly,
            schema: {
                tags,
                summary: 'Whether the system is empty (ready to import) and whether an export or import is running',
                security,
                response: responses({ 200: StatusResponse }, [401, 403]),
            },
        },
        SystemController.status,
    )
    router.post(
        '/export',
        {
            onRequest: superAdminOnly,
            schema: {
                tags,
                summary: 'Baixa o backup do banco inteiro (pg_dump) cifrado com a senha informada',
                security,
                body: exportBodySchema,
                response: responses({}, [400, 401, 403, 409, 500]),
            },
        },
        SystemController.exportSystem,
    )
    router.post(
        '/import',
        {
            onRequest: superAdminOnly,
            bodyLimit: IMPORT_LIMIT,
            schema: {
                tags,
                summary: 'Restaura um backup em sistema vazio (corpo octet-stream, senha no header x-backup-password)',
                security,
                response: responses({ 200: ImportResponse }, [400, 401, 403, 409, 500]),
            },
        },
        SystemController.importSystem,
    )
    router.get(
        '/version',
        {
            onRequest: superAdminOnly,
            schema: {
                tags,
                summary: 'Installed version and whether a newer one is published on the main branch',
                security,
                response: responses({ 200: VersionResponse }, [401, 403]),
            },
        },
        SystemController.getVersion,
    )
    router.get(
        '/settings',
        {
            onRequest: superAdminOnly,
            schema: {
                tags,
                summary: 'Global server settings (base SIP domain and default route plan)',
                security,
                response: responses({ 200: SettingsResponse }, [401, 403]),
            },
        },
        SystemController.getSettings,
    )
    router.patch(
        '/settings',
        {
            onRequest: superAdminOnly,
            schema: {
                tags,
                summary: 'Changes the base SIP domain and the default route plan',
                security,
                body: updateSettingsSchema,
                response: responses({ 200: SettingsResponse }, [400, 401, 403, 404]),
            },
        },
        SystemController.updateSettings,
    )
}

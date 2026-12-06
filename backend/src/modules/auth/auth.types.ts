// Usuário da sessão (o que vai no cache de auth e em req.user). Fica aqui para auth.cache não importar auth.service.
import type { users } from '../../db/schema'

export interface AuthUser {
    id: string
    email: string
    name: string
    role: (typeof users.$inferSelect)['role']
    tenantId: string | null
    // dono do sistema (único): só ele mexe na própria conta de super_admin
    isOwner: boolean
    // fuso da empresa do usuário (nome IANA); nulo para a equipe do provedor, que usa o padrão
    tenantTimezone: string | null
}

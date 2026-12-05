// Entrada do primeiro acesso. A senha do super_admin é escolhida aqui (única exceção à regra de senha gerada pela API:
// ainda não existe ninguém para entregá-la).
import { z } from 'zod'
import { sipDomainSchema } from '../../../lib/domain/sip'

export const MIN_ADMIN_PASSWORD = 12

export const bootstrapSchema = z.strictObject({
    name: z.string().trim().min(1).max(255),
    email: z.email().trim().toLowerCase().max(255),
    password: z
        .string()
        .min(MIN_ADMIN_PASSWORD, `A senha precisa ter pelo menos ${MIN_ADMIN_PASSWORD} caracteres`)
        .max(256),
    // domínio base dos tenants, ex: voip.seudominio.com.br (cada empresa vira empresa.<base>)
    sipBaseDomain: sipDomainSchema,
    // nome do plano de rotas inicial, criado vazio (as rotas dependem de troncos que ainda não existem)
    routePlanName: z.string().trim().min(1).max(255).default('Padrão'),
})
export type BootstrapInput = z.infer<typeof bootstrapSchema>

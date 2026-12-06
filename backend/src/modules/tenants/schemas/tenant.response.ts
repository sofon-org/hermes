// Respostas do módulo de tenants.
import { z } from 'zod'
import { tenantBlockSourceEnum, tenantStatusEnum } from '../../../db/schema'
import { paginatedResponse } from '../../../schemas/responses'

export const TenantSchema = z.object({
    id: z.string(),
    name: z.string(),
    sipDomain: z.string(),
    ixcContractId: z.number().nullable(),
    status: z.enum(tenantStatusEnum.enumValues),
    // quem bloqueou (manual pelo painel ou ixc pela sincronização), nulo quando ativo
    blockedBy: z.enum(tenantBlockSourceEnum.enumValues).nullable(),
    maxInbound: z.number(),
    maxOutbound: z.number(),
    // ADR-0026: CPS do tenant (soma das contas) e limite por minuto (nulo = só alerta de fraude)
    maxCps: z.number(),
    maxCallsPerMinute: z.number().nullable(),
    // teto de minutos de saída por dia no fuso do tenant (nulo = sem teto)
    maxDailyMinutes: z.number().nullable(),
    routePlanId: z.string(),
    // ADR-0025: internacional liberado (desligado por padrão) e prefixos E.164 extras bloqueados
    allowInternational: z.boolean(),
    blockedPrefixes: z.array(z.string()),
    // nome IANA, ex: America/Sao_Paulo
    timezone: z.string(),
    // só super_admin vê; para o tenant é sempre null
    internalNote: z.string().nullable(),
    createdAt: z.string(),
    updatedAt: z.string(),
})

export const TenantResponse = z.object({ success: z.literal(true), message: z.string(), tenant: TenantSchema })
export const TenantListResponse = paginatedResponse(TenantSchema)

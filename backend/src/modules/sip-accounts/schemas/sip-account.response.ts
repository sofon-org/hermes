// Respostas das contas SIP. O HA1 nunca sai.
import { z } from 'zod'
import { sipAccountAuthTypeEnum, sipAccountStatusEnum } from '../../../db/schema'
import { paginatedResponse } from '../../../schemas/responses'

export const SipAccountSchema = z.object({
    id: z.string(),
    tenantId: z.string(),
    username: z.string(),
    // usuário@domínio do tenant, o que vai no telefone
    sipUri: z.string(),
    authType: z.enum(sipAccountAuthTypeEnum.enumValues),
    status: z.enum(sipAccountStatusEnum.enumValues),
    areaCode: z.string(),
    maxInbound: z.number().nullable(),
    maxOutbound: z.number().nullable(),
    // sublimites de CPS e de chamadas por minuto (nulo = vale o do tenant)
    maxCps: z.number().nullable(),
    maxCallsPerMinute: z.number().nullable(),
    // sublimite do teto de minutos por dia (nulo = vale o do tenant)
    maxDailyMinutes: z.number().nullable(),
    callerIdDidId: z.string().nullable(),
    allowExternalCallerId: z.boolean(),
    routePlanId: z.string().nullable(),
    // prefixos E.164 extras que a conta não disca (somam aos do tenant e aos globais)
    blockedPrefixes: z.array(z.string()),
    // só super_admin vê; para o tenant é sempre null
    internalNote: z.string().nullable(),
    addresses: z.array(z.string()),
    createdAt: z.string(),
    updatedAt: z.string(),
})

export const SipAccountResponse = z.object({
    success: z.literal(true),
    message: z.string(),
    sipAccount: SipAccountSchema,
})
// digest: a senha gerada sai uma única vez (criação e reset); IP: sem senha
export const SipAccountWithPasswordResponse = SipAccountResponse.extend({ generatedPassword: z.string().nullable() })
export const SipAccountListResponse = paginatedResponse(SipAccountSchema)

// Configurações globais do servidor (tabela system_settings, chave e valor): domínio SIP base e plano de rotas padrão.
import { eq, inArray, sql } from 'drizzle-orm'
import { db } from '../../db/client'
import { routePlans, systemSettings } from '../../db/schema'
import { AppError } from '../../lib/errors'

export const SETTING_KEYS = {
    sipBaseDomain: 'sip_base_domain',
    defaultRoutePlanId: 'default_route_plan_id',
    bootstrappedAt: 'bootstrapped_at',
} as const

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0]

export const saveSettings = async (tx: Pick<Tx, 'insert'>, values: Record<string, string>) => {
    const rows = Object.entries(values).map(([key, value]) => ({ key, value }))
    if (rows.length === 0) return
    await tx
        .insert(systemSettings)
        .values(rows)
        .onConflictDoUpdate({
            target: systemSettings.key,
            set: { value: sql`excluded.value`, updatedAt: new Date() },
        })
}

export const getSettings = async () => {
    const rows = await db
        .select()
        .from(systemSettings)
        .where(inArray(systemSettings.key, [SETTING_KEYS.sipBaseDomain, SETTING_KEYS.defaultRoutePlanId]))
    const byKey = new Map(rows.map((row) => [row.key, row.value]))
    return {
        sipBaseDomain: byKey.get(SETTING_KEYS.sipBaseDomain) ?? null,
        defaultRoutePlanId: byKey.get(SETTING_KEYS.defaultRoutePlanId) ?? null,
    }
}

export const updateSettings = async (input: { sipBaseDomain?: string; defaultRoutePlanId?: string }) => {
    if (input.defaultRoutePlanId) {
        const [plan] = await db
            .select({ id: routePlans.id })
            .from(routePlans)
            .where(eq(routePlans.id, input.defaultRoutePlanId))
        if (!plan) throw new AppError('Plano de rotas não encontrado', 404)
    }
    await saveSettings(db, {
        ...(input.sipBaseDomain ? { [SETTING_KEYS.sipBaseDomain]: input.sipBaseDomain } : {}),
        ...(input.defaultRoutePlanId ? { [SETTING_KEYS.defaultRoutePlanId]: input.defaultRoutePlanId } : {}),
    })
    return getSettings()
}

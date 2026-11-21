// Retenção do CDR (ADR-0007): partições mensais criadas com antecedência (mês atual e os dois seguintes) e partições mais
// velhas que CDR_RETENTION_MONTHS apagadas inteiras (DROP é instantâneo, DELETE varreria a tabela).
import { sql } from 'drizzle-orm'
import { db } from '../../db/client'
import { env } from '../../lib/env'
import { logger } from '../../lib/logging/logger'

const PARTITION_NAME = /^cdrs_(\d{4})_(\d{2})$/

// Partições mensais cujo mês inteiro é anterior ao corte (o default nunca entra).
export const expiredPartitions = (names: string[], now: Date, retentionMonths: number) => {
    const cutoff = Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - retentionMonths, 1)
    return names.filter((name) => {
        const match = PARTITION_NAME.exec(name)
        return match ? Date.UTC(Number(match[1]), Number(match[2]) - 1, 1) < cutoff : false
    })
}

export const maintainCdrPartitions = async (now = new Date()) => {
    await db.execute(
        sql`select cdrs_ensure_partition((date_trunc('month', now()) + make_interval(months => m))::date) from generate_series(0, 2) as m`,
    )
    const children = await db.execute<{ name: string }>(
        sql`select inhrelid::regclass::text as name from pg_inherits where inhparent = 'cdrs'::regclass`,
    )
    const names = [...children].map((row) => row.name)
    for (const name of expiredPartitions(names, now, env.CDR_RETENTION_MONTHS)) {
        await db.execute(sql.raw(`drop table if exists "${name}"`))
        logger.info({ event: 'cdrs.partition_dropped', partition: name })
    }
}

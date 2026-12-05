import { describe, expect, test } from 'bun:test'
import { PgDialect } from 'drizzle-orm/pg-core'
import { dids } from '../../../db/schema'
import { buildCdrWhere } from '../../../modules/cdrs/cdrs.service'
import { inList, isScoped } from '../scope'

const dialect = new PgDialect()
const render = (condition: Parameters<PgDialect['sqlToQuery']>[0] | undefined) => dialect.sqlToQuery(condition as never)

const user = { id: 'u', role: 'user' as const, tenantId: 't1' }
const range = { from: new Date('2026-01-01'), to: new Date('2026-02-01') }

describe('escopo do usuário comum', () => {
    test('só o papel user é restrito', () => {
        expect(isScoped(user)).toBe(true)
        expect(isScoped({ role: 'admin' })).toBe(false)
        expect(isScoped({ role: 'super_admin' })).toBe(false)
    })

    test('lista vazia vira false, nunca remove a condição', () => {
        expect(render(inList(dids.id, [])).sql).toBe('false')
        expect(render(inList(dids.id, ['a', 'b'])).sql).toContain('in')
    })

    test('CDR sem atribuição não enxerga nada', () => {
        const query = render(buildCdrWhere(user, range, { didIds: [], didNumbers: [], sipAccountIds: [] }))
        expect(query.sql).toContain('false')
    })

    test('CDR restrito filtra por conta ou DID e mantém o tenant', () => {
        const query = render(
            buildCdrWhere(user, range, { didIds: ['d1'], didNumbers: ['5511912345678'], sipAccountIds: ['s1'] }),
        )
        expect(query.sql).toContain('"sip_account_id" in')
        expect(query.sql).toContain('"did" in')
        expect(query.sql).toContain('"tenant_id" =')
        expect(query.params).toContain('t1')
        expect(query.params).toContain('5511912345678')
    })

    test('sem escopo (admin) o filtro de conta e DID não aparece', () => {
        const query = render(buildCdrWhere({ ...user, role: 'admin' }, range))
        expect(query.sql).not.toContain('"did" in')
    })
})

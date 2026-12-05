import { describe, expect, test } from 'bun:test'
import { createTrunkGroupSchema, updateTrunkGroupSchema } from '../schemas/trunk-group.schema'

describe('schemas de grupo de tronco', () => {
    test('criação sem ordering fica manual', () => {
        expect(createTrunkGroupSchema.parse({ name: 'g', trunkIds: ['a'] }).ordering).toBe('manual')
    })
    test('ordering só aceita manual, lowest_cost ou random', () => {
        expect(createTrunkGroupSchema.parse({ name: 'g', trunkIds: ['a'], ordering: 'lowest_cost' }).ordering).toBe(
            'lowest_cost',
        )
        expect(createTrunkGroupSchema.safeParse({ name: 'g', trunkIds: ['a'], ordering: 'random' }).success).toBe(true)
        expect(createTrunkGroupSchema.safeParse({ name: 'g', trunkIds: ['a'], ordering: 'fifo' }).success).toBe(false)
    })
    test('PATCH do nome não volta a ordenação para manual', () => {
        expect(updateTrunkGroupSchema.parse({ name: 'novo' })).toEqual({ name: 'novo' })
        expect(updateTrunkGroupSchema.parse({ ordering: 'lowest_cost' })).toEqual({ ordering: 'lowest_cost' })
    })
})

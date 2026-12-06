// Garante que os idiomas têm as mesmas chaves e que todo código de erro do backend tem tradução.

import { describe, expect, test } from "vitest"
import catalog from "../../../backend/src/lib/error-codes.ts?raw"

const files = import.meta.glob<Record<string, unknown>>("./*/*.json", { eager: true, import: "default" })

const flatten = (value: unknown, prefix = ""): string[] =>
    value && typeof value === "object"
        ? Object.entries(value).flatMap(([key, child]) => flatten(child, prefix ? `${prefix}.${key}` : key))
        : [prefix]

const keysOf = (lang: string) => {
    const result = new Map<string, string[]>()
    for (const [path, content] of Object.entries(files)) {
        const [, language, ns] = /\.\/([^/]+)\/([^/]+)\.json$/.exec(path) ?? []
        if (language === lang && ns) result.set(ns, flatten(content).sort())
    }
    return result
}

describe("locales", () => {
    const en = keysOf("en")
    const pt = keysOf("pt-BR")

    test("mesmos namespaces e mesmas chaves em en e pt-BR", () => {
        expect([...pt.keys()].sort()).toEqual([...en.keys()].sort())
        for (const [ns, keys] of en) expect(pt.get(ns), `namespace ${ns}`).toEqual(keys)
    })

    test("todo código de erro do backend tem tradução", () => {
        const codes = [...catalog.matchAll(/^\s*'([a-z0-9_]+\.[a-z0-9_]+)':/gm)].map((match) => match[1])
        expect(codes.length).toBeGreaterThan(50)
        const have = new Set(en.get("errors"))
        expect(codes.filter((code) => !have.has(code ?? ""))).toEqual([])
    })
})

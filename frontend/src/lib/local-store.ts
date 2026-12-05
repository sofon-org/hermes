// Preferências locais do atendimento (ex: ERP escolhido por empresa), guardadas no IndexedDB do navegador.
// Qualquer falha (navegador sem IndexedDB, janela anônima) é engolida: a preferência só deixa de persistir.
import { createStore, del, get, keys, set } from "idb-keyval"

const store = typeof indexedDB === "undefined" ? undefined : createStore("hermes", "preferences")

export const localStore = {
    async get<T>(key: string): Promise<T | undefined> {
        if (!store) return undefined
        try {
            return await get<T>(key, store)
        } catch {
            return undefined
        }
    },
    async set(key: string, value: unknown) {
        if (!store) return
        try {
            await set(key, value, store)
        } catch {
            // sem persistência
        }
    },
    async keysWithPrefix(prefix: string): Promise<string[]> {
        if (!store) return []
        try {
            return (await keys<string>(store)).filter((key) => typeof key === "string" && key.startsWith(prefix))
        } catch {
            return []
        }
    },
    async remove(key: string) {
        if (!store) return
        try {
            await del(key, store)
        } catch {
            // sem persistência
        }
    },
}

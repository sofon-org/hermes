// Instância axios única da API: cookie de sessão, refresh serializado em 401 e aviso ao app quando a sessão acaba.
import axios, { type AxiosError, isAxiosError } from "axios"
import i18n from "@/lib/i18n"
import { localStore } from "@/lib/local-store"
import { SessionEndedError } from "@/lib/session-error"

declare module "axios" {
    interface AxiosRequestConfig {
        // marca a requisição que não deve tentar renovar a sessão (login, refresh, logout)
        skipRefresh?: boolean
        // 401 esperado (checagem de sessão ao abrir o app): não avisa "sessão expirada", o guard de rota decide
        silent401?: boolean
        retried?: boolean
    }
}

export const api = axios.create({
    baseURL: import.meta.env.VITE_API_URL ?? "/api/v1",
    withCredentials: true,
})

// o backend ainda não traduz nada, mas o cabeçalho deixa o idioma disponível para e-mails e relatórios futuros
api.interceptors.request.use((config) => {
    config.headers.set("Accept-Language", i18n.language)
    return config
})

let onSessionExpired: (() => void) | null = null
export const setSessionExpiredHandler = (handler: (() => void) | null) => {
    onSessionExpired = handler
}

// Para quem renova a sessão por fora do axios (WebSocket): o refresh tem skipRefresh, então o interceptor não avisa sozinho.
export const notifySessionExpired = () => onSessionExpired?.()

// Refresh é de uso único no backend: duas chamadas com o mesmo cookie derrubam a sessão inteira (e o backend limpa os
// cookies, o que desloga todas as abas). Por isso uma promise só por aba, e entre abas um Web Lock: a segunda aba espera
// a primeira, vê no IndexedDB que o cookie acabou de ser renovado e não renova de novo.
const REFRESH_LOCK = "hermes-auth-refresh"
const REFRESH_STAMP = "auth:last-refresh"
const FRESH_WINDOW_MS = 10_000

const renewCookies = async () => {
    const last = await localStore.get<number>(REFRESH_STAMP)
    if (last && Date.now() - last < FRESH_WINDOW_MS) return
    try {
        await api.post("/auth/refresh", undefined, { skipRefresh: true })
    } catch (err) {
        // só 401/403 encerra a sessão; rede ou 5xx (API reiniciando) sobe como está e o usuário continua logado
        const status = isAxiosError(err) ? err.response?.status : undefined
        if (status === 401 || status === 403) throw new SessionEndedError()
        throw err
    }
    await localStore.set(REFRESH_STAMP, Date.now())
}

let refreshing: Promise<void> | null = null
export const refreshSession = () => {
    refreshing ??= (navigator.locks ? navigator.locks.request(REFRESH_LOCK, renewCookies) : renewCookies()).finally(
        () => {
            refreshing = null
        },
    )
    return refreshing
}

api.interceptors.response.use(
    (response) => response,
    async (error: AxiosError) => {
        const config = error.config
        if (error.response?.status !== 401 || !config || config.skipRefresh || config.retried) throw error
        config.retried = true
        try {
            await refreshSession()
        } catch (err) {
            // refresh que falhou por rede ou 5xx sobe o próprio erro: devolver o 401 original faria quem chama achar
            // que a sessão acabou (e o guard mandaria para o login com os cookies ainda válidos)
            if (!(err instanceof SessionEndedError)) throw err
            if (!config.silent401) onSessionExpired?.()
            throw error
        }
        return api(config)
    },
)

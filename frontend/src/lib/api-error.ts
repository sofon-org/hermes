// Traduz erro do axios (envelope { success: false, code, message, params?, errors? } do backend) em texto para toast e formulário.
// O backend responde `code` estável e `message` em inglês: a tradução vem de `locales/<idioma>/errors.json`, e o `message`
// serve de reserva quando o código ainda não tem texto.
import { isAxiosError } from "axios"
import i18n from "@/lib/i18n"

type ErrorParams = Record<string, string | number>
type FieldError = { path: string; code?: string; message: string; params?: ErrorParams }
type ApiErrorBody = { code?: string; message?: string; params?: ErrorParams; errors?: FieldError[] }

// `too_small` do Zod muda de frase conforme o tipo (texto, número, lista): o backend manda o tipo em `origin`.
const translateCode = (code: string | undefined, params: ErrorParams | undefined, fallback: string) => {
    if (!code) return fallback
    const base = `errors:${code.replace(/^zod\./, "zod.")}`
    const origin = params?.origin
    const key = origin !== undefined && i18n.exists(`${base}_${origin}`) ? `${base}_${origin}` : base
    return i18n.t(key, { ...params, defaultValue: fallback })
}

// Mensagem do formulário de dentro do front (schema zod do cliente): é uma chave `ns:chave` ou texto já pronto.
export const translateMessage = (message: string | undefined) =>
    message && /^[a-z-]+:[\w.]+$/i.test(message) ? i18n.t(message) : message

export const apiError = (err: unknown, fallback: string) => {
    if (!isAxiosError<ApiErrorBody>(err)) return fallback
    if (!err.response) return i18n.t("errors:status.offline")
    const { status, data, headers } = err.response
    const first = data?.errors?.[0]
    const statusText = i18n.t(`errors:status.${status}`, { defaultValue: fallback })
    const base = first
        ? `${first.path}: ${translateCode(first.code, first.params, first.message)}`
        : data?.code
          ? translateCode(data.code, data.params, data.message ?? statusText)
          : (data?.message ?? statusText)
    // x-request-id ajuda o suporte a achar a requisição no log
    const requestId = status >= 500 ? headers["x-request-id"] : null
    return requestId ? `${base} (id ${requestId})` : base
}

export const apiStatus = (err: unknown) => (isAxiosError(err) ? err.response?.status : undefined)

// Com responseType blob o corpo do erro também chega como Blob: lê o JSON dele para mostrar a mensagem do backend.
export const apiBlobError = async (err: unknown, fallback: string) => {
    if (isAxiosError(err) && err.response?.data instanceof Blob) {
        try {
            const body = JSON.parse(await err.response.data.text()) as ApiErrorBody
            if (body.code) return translateCode(body.code, body.params, body.message ?? fallback)
        } catch {
            return apiError(err, fallback)
        }
    }
    return apiError(err, fallback)
}

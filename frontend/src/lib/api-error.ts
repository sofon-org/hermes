// Traduz erro do axios (envelope { success: false, message, errors? } do backend) em texto para toast e formulário.
import { isAxiosError } from "axios"

type ApiErrorBody = { message?: string; errors?: { path: string; message: string }[] }

const statusFallback: Record<number, string> = {
    401: "Sessão expirada, entre novamente",
    403: "Você não tem permissão para isso",
    404: "Não encontrado",
    409: "Conflito com o estado atual do registro",
    429: "Muitas tentativas, aguarde um instante",
    502: "Serviço externo indisponível, tente de novo",
}

export const apiError = (err: unknown, fallback: string) => {
    if (!isAxiosError<ApiErrorBody>(err)) return fallback
    if (!err.response) return "Sem conexão com o servidor"
    const { status, data, headers } = err.response
    const first = data?.errors?.[0]
    const base = first ? `${first.path}: ${first.message}` : (data?.message ?? statusFallback[status] ?? fallback)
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
            if (body.message) return body.message
        } catch {
            return apiError(err, fallback)
        }
    }
    return apiError(err, fallback)
}

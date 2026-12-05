// Executa uma mutation com o ciclo de toast padrão (loading, success ou error) e devolve o resultado ou null se falhou.
import { toast } from "sonner"
import { apiError } from "@/lib/api-error"

type ToastMessages = { loading: string; success: string; error: string }

export const runWithToast = async <T>(
    messages: ToastMessages,
    action: () => Promise<T>,
    onError?: (err: unknown) => void,
): Promise<T | null> => {
    const id = toast.loading(messages.loading)
    try {
        const result = await action()
        toast.success(messages.success, { id })
        return result
    } catch (err) {
        toast.error(apiError(err, messages.error), { id })
        onError?.(err)
        return null
    }
}

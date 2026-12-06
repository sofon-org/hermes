// QueryClient único do app: sem retry nem refetch ao focar, toast global de falha de query (mutation trata no hook).
import { MutationCache, QueryCache, QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { toast } from "sonner"
import { apiError, apiStatus } from "@/lib/api-error"
import i18n from "@/lib/i18n"

export const queryClient = new QueryClient({
    queryCache: new QueryCache({
        onError: (error, query) => {
            // 401 já é tratado pelo refresh e pelo guard de rota. 404 em detalhe é estado da própria tela ("não encontrado").
            if (query.meta?.suppressErrorToast || apiStatus(error) === 401 || apiStatus(error) === 404) return
            toast.error(apiError(error, i18n.t("shared:queryError")))
        },
    }),
    mutationCache: new MutationCache(),
    defaultOptions: { queries: { retry: false, refetchOnWindowFocus: false, staleTime: 30_000 } },
})

export function QueryProvider({ children }: { children: React.ReactNode }) {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
}

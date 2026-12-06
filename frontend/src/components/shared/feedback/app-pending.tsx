// Tela de espera do router (checagem de sessão e rotas com loader). O router só a mostra depois de `defaultPendingMs`,
// então navegação rápida não pisca.
import { useTranslation } from "react-i18next"
import { Spinner } from "@/components/ui/spinner"

export function AppPending() {
    const { t } = useTranslation()
    return (
        <div role="status" aria-live="polite" className="flex min-h-svh flex-col items-center justify-center gap-3">
            <Spinner className="size-6" />
            <p className="text-muted-foreground text-sm">{t("loading")}</p>
        </div>
    )
}

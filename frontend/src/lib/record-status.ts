// Status de cadastro (tenant, conta SIP, tronco) com rótulos traduzidos. Cada recurso usa o subconjunto que o enum dele tem.
// Os mapas usam getters: o texto é avaliado a cada leitura, então acompanha o idioma ativo.
import i18n from "@/lib/i18n"

export const recordStatuses = ["active", "blocked", "inactive"] as const
export type RecordStatus = (typeof recordStatuses)[number]

export const statusLabels: Record<RecordStatus, string> = {
    get active() {
        return i18n.t("shared:status.active")
    },
    get blocked() {
        return i18n.t("shared:status.blocked")
    },
    get inactive() {
        return i18n.t("shared:status.inactive")
    },
}

// Valor "all" nos filtros significa sem filtro e não é enviado ao backend.
export const statusFilterLabels: Record<string, string> = {
    get all() {
        return i18n.t("shared:status.all")
    },
    get active() {
        return statusLabels.active
    },
    get blocked() {
        return statusLabels.blocked
    },
    get inactive() {
        return statusLabels.inactive
    },
}

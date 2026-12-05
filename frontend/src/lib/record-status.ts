// Status de cadastro (tenant, conta SIP, tronco) com os rótulos em pt-BR. Cada recurso usa o subconjunto que o enum dele tem.
export const recordStatuses = ["active", "blocked", "inactive"] as const
export type RecordStatus = (typeof recordStatuses)[number]

export const statusLabels: Record<RecordStatus, string> = {
    active: "Ativo",
    blocked: "Bloqueado",
    inactive: "Inativo",
}

// Valor "all" nos filtros significa sem filtro e não é enviado ao backend.
export const statusFilterLabels: Record<string, string> = { all: "Todos os status", ...statusLabels }

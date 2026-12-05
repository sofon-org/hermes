// Selo do status de cadastro (ativo, bloqueado, inativo) com tom semântico.
import { statusTones, ToneBadge } from "@/components/shared/badges/tone-badge"
import { type RecordStatus, statusLabels } from "@/lib/record-status"

export function StatusBadge({ status }: { status: RecordStatus }) {
    return <ToneBadge tone={statusTones[status]}>{statusLabels[status]}</ToneBadge>
}

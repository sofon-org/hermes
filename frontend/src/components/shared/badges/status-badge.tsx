// Selo do status de cadastro (ativo, bloqueado, inativo) com tom semântico.

import { useTranslation } from "react-i18next"
import { statusTones, ToneBadge } from "@/components/shared/badges/tone-badge"
import type { RecordStatus } from "@/lib/record-status"

export function StatusBadge({ status }: { status: RecordStatus }) {
    const { t } = useTranslation("shared")
    return <ToneBadge tone={statusTones[status]}>{t(`status.${status}`)}</ToneBadge>
}

// Ramais agrupados por empresa: barra online/offline, selo de queda em massa e a lista de ramais carregada só ao abrir o grupo.
import { ChevronRightIcon, PhoneOffIcon } from "lucide-react"
import { useState } from "react"
import { useTranslation } from "react-i18next"
import { ToneBadge } from "@/components/shared/badges/tone-badge"
import { TableEmpty } from "@/components/shared/feedback/table-empty"
import { Card } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { isMassDrop, since, useTenantExtensions } from "@/hooks/use-monitoring"
import { cn } from "@/lib/utils"
import { cardDanger } from "./card-styles"
import type { ExtensionGroupProps, ExtensionGroupsProps } from "./types"

function GroupExtensions({ tenantId }: { tenantId: string }) {
    const { t } = useTranslation("monitoring")
    const { extensions, loading } = useTenantExtensions(tenantId, true)
    if (loading) {
        return (
            <div className="space-y-2 p-3">
                {["a", "b", "c"].map((key) => (
                    <Skeleton key={key} className="h-5 rounded-md" />
                ))}
            </div>
        )
    }
    return (
        <ul className="divide-y border-t">
            {extensions.map((extension) => (
                <li
                    key={extension.sipAccountId}
                    className="grid grid-cols-[auto_1fr_auto] items-center gap-x-3 gap-y-0.5 px-4 py-2 text-xs sm:grid-cols-[auto_minmax(0,1fr)_minmax(0,1fr)_auto_auto]"
                >
                    <span
                        className={cn(
                            "size-2 rounded-full",
                            extension.state === "online" ? "bg-emerald-500" : "bg-red-500",
                        )}
                    />
                    <span className="truncate font-medium">{extension.username}</span>
                    <span className="text-muted-foreground hidden truncate sm:block">{extension.userAgent ?? "-"}</span>
                    <span className="text-muted-foreground hidden font-mono sm:block">{extension.address ?? "-"}</span>
                    <span className="text-muted-foreground whitespace-nowrap">
                        {t(extension.state === "online" ? "groups.online" : "groups.offline", {
                            since: since(extension.since),
                        })}
                    </span>
                </li>
            ))}
        </ul>
    )
}

function ExtensionGroup({ group }: ExtensionGroupProps) {
    const { t } = useTranslation("monitoring")
    const [open, setOpen] = useState(false)
    const massDrop = isMassDrop(group)
    const onlinePercent = group.total === 0 ? 0 : (group.online / group.total) * 100
    return (
        <Card className={cn("gap-0 py-0", massDrop && cardDanger)}>
            <button
                type="button"
                aria-expanded={open}
                onClick={() => setOpen((value) => !value)}
                className="hover:bg-muted/40 flex w-full items-center gap-3 px-4 py-3 text-left transition-colors"
            >
                <ChevronRightIcon
                    className={cn("text-muted-foreground size-4 shrink-0 transition-transform", open && "rotate-90")}
                />
                <span className="min-w-0 flex-1 truncate text-[13px] font-medium">{group.tenantName}</span>
                {massDrop ? <ToneBadge tone="danger">{t("groups.massDrop")}</ToneBadge> : null}
                <div
                    className="hidden h-1.5 w-28 shrink-0 overflow-hidden rounded-full bg-red-500 sm:block"
                    role="img"
                    aria-label={t("groups.barLabel", { online: group.online, offline: group.offline })}
                >
                    <div className="h-full bg-emerald-500" style={{ width: `${onlinePercent}%` }} />
                </div>
                <span className="text-muted-foreground w-24 shrink-0 text-right text-xs tabular-nums">
                    <span className="text-foreground font-medium">{group.online}</span>{" "}
                    {t("groups.ofTotal", { total: group.total })}
                </span>
            </button>
            {open ? <GroupExtensions tenantId={group.tenantId} /> : null}
        </Card>
    )
}

export function ExtensionGroups({ groups, loading, hasFilters }: ExtensionGroupsProps) {
    const { t } = useTranslation("monitoring")
    if (loading) {
        return (
            <div className="space-y-2">
                {["a", "b", "c", "d"].map((key) => (
                    <Skeleton key={key} className="h-[46px] rounded-xl" />
                ))}
            </div>
        )
    }
    if (groups.length === 0) {
        return (
            <TableEmpty
                icon={PhoneOffIcon}
                title={t("groups.emptyTitle")}
                hasFilters={hasFilters}
                emptyHint={t("groups.emptyHint")}
            />
        )
    }
    return (
        <div className="space-y-2">
            {groups.map((group) => (
                <ExtensionGroup key={group.tenantId} group={group} />
            ))}
        </div>
    )
}

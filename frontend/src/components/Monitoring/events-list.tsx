// Histórico de quedas e voltas, mais recente primeiro: o que aconteceu, quando e quanto durou o estado anterior.
import { ActivityIcon, NetworkIcon, PhoneIcon } from "lucide-react"
import { toneClasses } from "@/components/shared/badges/tone-badge"
import { TableEmpty } from "@/components/shared/feedback/table-empty"
import { Card } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { eventStateLabels, formatSpan } from "@/hooks/use-monitoring"
import { formatDateTime } from "@/lib/format-datetime"
import { cn } from "@/lib/utils"
import type { EventsListProps } from "./types"

export function EventsList({ events, loading }: EventsListProps) {
    if (loading) {
        return (
            <div className="space-y-2">
                {["a", "b", "c", "d"].map((key) => (
                    <Skeleton key={key} className="h-12 rounded-xl" />
                ))}
            </div>
        )
    }
    if (events.length === 0) {
        return (
            <TableEmpty
                icon={ActivityIcon}
                title="Nenhum evento ainda"
                hasFilters={false}
                emptyHint="Quando um tronco ou ramal cair ou voltar, aparece aqui."
            />
        )
    }
    return (
        <Card className="gap-0 py-0">
            <ul className="divide-y">
                {events.map((event) => {
                    const bad = event.state === "down" || event.state === "offline"
                    const Icon = event.entityType === "trunk" ? NetworkIcon : PhoneIcon
                    return (
                        <li key={event.id} className="flex items-center gap-3 px-4 py-2.5">
                            <span
                                className={cn(
                                    "grid size-7 shrink-0 place-items-center rounded-full",
                                    bad ? toneClasses.danger : toneClasses.success,
                                )}
                            >
                                <Icon className="size-3.5" />
                            </span>
                            <div className="min-w-0 flex-1">
                                <p className="truncate text-[13px]">
                                    <span className="font-medium">{event.name}</span> {eventStateLabels[event.state]}
                                    {event.previousSeconds !== null && !bad
                                        ? ` (ficou fora ${formatSpan(event.previousSeconds)})`
                                        : ""}
                                </p>
                                {event.detail && bad ? (
                                    <p className="text-muted-foreground truncate text-xs">{event.detail}</p>
                                ) : null}
                            </div>
                            <span className="text-muted-foreground shrink-0 text-xs whitespace-nowrap tabular-nums">
                                {formatDateTime(event.at)}
                            </span>
                        </li>
                    )
                })}
            </ul>
        </Card>
    )
}

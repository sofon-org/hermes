// Escolha e ordem dos troncos de um grupo: lista ordenada com subir, descer e remover, mais os troncos ainda disponíveis.
import { ArrowDownIcon, ArrowUpIcon, PlusIcon, XIcon } from "lucide-react"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"
import { useTranslation } from "react-i18next"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { moveItem } from "@/hooks/use-trunk-groups"
import { cn } from "@/lib/utils"
import type { TrunkOrderPickerProps } from "./types"

// Entrada e saída curtas; a lista reorganiza com layout (ao subir ou descer, os vizinhos trocam de lugar deslizando)
const EASE = [0.22, 1, 0.36, 1] as const

export function TrunkOrderPicker({ value, onChange, trunks, loading, invalid }: TrunkOrderPickerProps) {
    const { t } = useTranslation("trunkGroups")
    const reduce = useReducedMotion()
    const spring = reduce ? { duration: 0 } : { type: "spring" as const, stiffness: 500, damping: 40 }
    const fade = { duration: reduce ? 0 : 0.18, ease: EASE }
    if (loading) {
        return (
            <div className="space-y-2">
                <Skeleton className="h-8 w-full" />
                <Skeleton className="h-8 w-full" />
            </div>
        )
    }

    const byId = new Map(trunks.map((trunk) => [trunk.id, trunk]))
    const available = trunks.filter((trunk) => !value.includes(trunk.id))

    return (
        <div className="space-y-3">
            <ol className={cn("divide-y overflow-hidden rounded-xl border", invalid && "border-destructive")}>
                {value.length === 0 ? (
                    <li className="text-muted-foreground px-3 py-2 text-xs">{t("picker.none")}</li>
                ) : null}
                <AnimatePresence initial={false}>
                    {value.map((id, index) => {
                        const name = byId.get(id)?.name ?? t("picker.removed")
                        return (
                            <motion.li
                                key={id}
                                layout="position"
                                initial={{ opacity: 0, x: reduce ? 0 : -12 }}
                                animate={{ opacity: 1, x: 0 }}
                                exit={{ opacity: 0, x: reduce ? 0 : 12 }}
                                transition={{ layout: spring, opacity: fade, x: fade }}
                                className="bg-background flex items-center gap-2 px-3 py-1.5"
                            >
                                <span className="text-muted-foreground w-5 text-xs tabular-nums">{index + 1}.</span>
                                <span className="min-w-0 flex-1 truncate text-sm">{name}</span>
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon-sm"
                                    aria-label={t("picker.moveUp", { name })}
                                    disabled={index === 0}
                                    onClick={() => onChange(moveItem(value, index, -1))}
                                >
                                    <ArrowUpIcon />
                                </Button>
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon-sm"
                                    aria-label={t("picker.moveDown", { name })}
                                    disabled={index === value.length - 1}
                                    onClick={() => onChange(moveItem(value, index, 1))}
                                >
                                    <ArrowDownIcon />
                                </Button>
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon-sm"
                                    aria-label={t("picker.remove", { name })}
                                    onClick={() => onChange(value.filter((item) => item !== id))}
                                >
                                    <XIcon />
                                </Button>
                            </motion.li>
                        )
                    })}
                </AnimatePresence>
            </ol>
            {available.length > 0 ? (
                <div className="space-y-1.5">
                    <p className="text-muted-foreground text-xs">{t("picker.add")}</p>
                    <div className="flex max-h-28 flex-wrap gap-1.5 overflow-y-auto">
                        <AnimatePresence initial={false}>
                            {available.map((trunk) => (
                                <motion.div
                                    key={trunk.id}
                                    layout
                                    initial={{ opacity: 0, scale: reduce ? 1 : 0.9 }}
                                    animate={{ opacity: 1, scale: 1 }}
                                    exit={{ opacity: 0, scale: reduce ? 1 : 0.9 }}
                                    transition={{ layout: spring, opacity: fade, scale: fade }}
                                >
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        onClick={() => onChange([...value, trunk.id])}
                                    >
                                        <PlusIcon />
                                        {trunk.name}
                                    </Button>
                                </motion.div>
                            ))}
                        </AnimatePresence>
                    </div>
                </div>
            ) : null}
        </div>
    )
}

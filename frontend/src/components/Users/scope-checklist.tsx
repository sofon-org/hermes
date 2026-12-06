// Lista de itens com caixa de seleção e busca (DIDs e contas SIP que o usuário enxerga). Até 100 itens, os mesmos das listas auxiliares.
import { useMemo, useState } from "react"
import { useTranslation } from "react-i18next"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

type ScopeChecklistProps = {
    title: string
    emptyText: string
    ids: string[]
    labels: Record<string, string>
    value: string[]
    onChange: (value: string[]) => void
}

export function ScopeChecklist({ title, emptyText, ids, labels, value, onChange }: ScopeChecklistProps) {
    const { t } = useTranslation("users")
    const [query, setQuery] = useState("")
    const selected = useMemo(() => new Set(value), [value])
    const visible = ids.filter((id) => (labels[id] ?? "").toLowerCase().includes(query.trim().toLowerCase()))
    const toggle = (id: string, checked: boolean) =>
        onChange(checked ? [...value, id] : value.filter((item) => item !== id))

    return (
        <div className="space-y-1.5">
            <div className="flex items-center justify-between">
                <Label>{title}</Label>
                <span className="text-muted-foreground text-xs">{t("scope.selected", { count: value.length })}</span>
            </div>
            {ids.length === 0 ? (
                <p className="text-muted-foreground rounded-xl border border-dashed p-3 text-xs">{emptyText}</p>
            ) : (
                <div className="rounded-xl border">
                    <Input
                        value={query}
                        onChange={(event) => setQuery(event.target.value)}
                        placeholder={t("scope.searchPlaceholder")}
                        className="rounded-b-none border-0 border-b shadow-none"
                    />
                    <ul className="max-h-36 overflow-y-auto p-1">
                        {visible.map((id) => (
                            <li key={id} className="hover:bg-muted flex items-center gap-2 rounded-lg px-2 py-1.5">
                                <Checkbox
                                    id={`${title}-${id}`}
                                    checked={selected.has(id)}
                                    onCheckedChange={(next) => toggle(id, next)}
                                />
                                <Label
                                    htmlFor={`${title}-${id}`}
                                    className="flex-1 cursor-pointer truncate font-mono text-xs font-normal"
                                >
                                    {labels[id]}
                                </Label>
                            </li>
                        ))}
                        {visible.length === 0 ? (
                            <li className="text-muted-foreground px-2 py-1.5 text-xs">{t("scope.nothingFound")}</li>
                        ) : null}
                    </ul>
                </div>
            )}
        </div>
    )
}

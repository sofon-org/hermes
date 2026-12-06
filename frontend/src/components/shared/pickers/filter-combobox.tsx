// Filtro com busca (Popover + Command) sobre um mapa valor -> rótulo: para listas que crescem (tenants, operadoras),
// onde o Select comum obriga a rolar. Mesmo contrato do FilterSelect.
import { ChevronDownIcon } from "lucide-react"
import { useState } from "react"
import { useTranslation } from "react-i18next"
import { Button } from "@/components/ui/button"
import { Command, CommandEmpty, CommandInput, CommandItem, CommandList } from "@/components/ui/command"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { cn } from "@/lib/utils"

type FilterComboboxProps<T extends string> = {
    value: T
    onValueChange: (value: T) => void
    items: Record<string, string>
    label: string
    searchPlaceholder?: string
    className?: string
}

export function FilterCombobox<T extends string>({
    value,
    onValueChange,
    items,
    label,
    searchPlaceholder,
    className,
}: FilterComboboxProps<T>) {
    const { t } = useTranslation("shared")
    const [open, setOpen] = useState(false)
    return (
        <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger
                render={
                    <Button
                        type="button"
                        variant="outline"
                        role="combobox"
                        aria-label={label}
                        aria-expanded={open}
                        className={cn("w-48 justify-between font-normal", className)}
                    />
                }
            >
                <span className="truncate">{items[value] ?? value}</span>
                <ChevronDownIcon className="text-muted-foreground pointer-events-none size-3.5" />
            </PopoverTrigger>
            <PopoverContent align="start" className="w-64 gap-0 p-0">
                <Command className="gap-1.5 p-1.5">
                    <CommandInput placeholder={searchPlaceholder ?? t("filter.searchPlaceholder")} />
                    <CommandList>
                        <CommandEmpty>{t("filter.empty")}</CommandEmpty>
                        {Object.entries(items).map(([key, text]) => (
                            <CommandItem
                                key={key}
                                value={text}
                                data-checked={key === value}
                                onSelect={() => {
                                    onValueChange(key as T)
                                    setOpen(false)
                                }}
                            >
                                <span className="truncate">{text}</span>
                            </CommandItem>
                        ))}
                    </CommandList>
                </Command>
            </PopoverContent>
        </Popover>
    )
}

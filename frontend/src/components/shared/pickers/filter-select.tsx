// Select de filtro sobre um mapa valor -> rótulo (usa `items` para o trigger fechado mostrar o rótulo, não o valor bruto).
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { cn } from "@/lib/utils"

type FilterSelectProps<T extends string> = {
    value: T
    onValueChange: (value: T) => void
    items: Record<string, string>
    label: string
    className?: string
}

export function FilterSelect<T extends string>({
    value,
    onValueChange,
    items,
    label,
    className,
}: FilterSelectProps<T>) {
    return (
        <Select items={items} value={value} onValueChange={(next) => next && onValueChange(next as T)}>
            <SelectTrigger aria-label={label} className={cn("w-40", className)}>
                <SelectValue />
            </SelectTrigger>
            <SelectContent>
                {Object.entries(items).map(([key, text]) => (
                    <SelectItem key={key} value={key}>
                        {text}
                    </SelectItem>
                ))}
            </SelectContent>
        </Select>
    )
}

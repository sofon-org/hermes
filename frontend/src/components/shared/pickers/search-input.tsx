// Campo de busca das listagens, com ícone de lupa. O atraso (debounce) fica a cargo de quem usa.
import { SearchIcon } from "lucide-react"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"

// `className` troca a largura padrão (ex: `max-w-none` para ocupar a linha toda numa coluna estreita)
type SearchInputProps = { value: string; onChange: (value: string) => void; placeholder: string; className?: string }

export function SearchInput({ value, onChange, placeholder, className }: SearchInputProps) {
    return (
        <div className={cn("relative w-full max-w-64", className)}>
            <SearchIcon className="text-muted-foreground pointer-events-none absolute top-1/2 left-2 size-3.5 -translate-y-1/2" />
            <Input
                type="search"
                autoComplete="off"
                aria-label={placeholder}
                className="pl-7"
                placeholder={placeholder}
                value={value}
                onChange={(event) => onChange(event.target.value)}
            />
        </div>
    )
}

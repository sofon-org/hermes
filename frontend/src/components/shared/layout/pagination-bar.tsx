// Rodapé de paginação das listagens (Anterior, página x de y, Próxima) sobre o envelope { total, limit, page }.
import { useState } from "react"
import { useTranslation } from "react-i18next"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Spinner } from "@/components/ui/spinner"
import { formatNumber } from "@/lib/locale"
import { pageCount } from "@/lib/pagination"
import { cn } from "@/lib/utils"

type PaginationBarProps = {
    total: number
    limit: number
    page: number
    onPageChange: (page: number) => void
    // gruda no fim da área de rolagem (diálogos com lista longa): trocar de página sem rolar até o fim
    sticky?: boolean
    disabled?: boolean
    // buscando outra página: mostra o spinner ao lado de "Página x de y"
    fetching?: boolean
    // o total parou de contar no limite (há mais registros): mostra "10.000+" e sugere refinar o filtro
    totalCapped?: boolean
}

// Clicar em "Página x de y" abre um campo para saltar direto a qualquer página, sem avançar de uma em uma
function PageJump({
    page,
    pages,
    disabled,
    onPageChange,
}: {
    page: number
    pages: number
    disabled?: boolean
    onPageChange: (page: number) => void
}) {
    const { t } = useTranslation("shared")
    const [open, setOpen] = useState(false)
    const [value, setValue] = useState("")
    const target = Math.min(pages, Math.max(1, Number(value) || 0))

    const go = () => {
        if (!value) return
        onPageChange(target)
        setOpen(false)
    }

    return (
        <Popover
            open={open}
            onOpenChange={(next) => {
                setOpen(next)
                if (next) setValue(String(page))
            }}
        >
            <PopoverTrigger
                disabled={disabled || pages <= 1}
                render={<Button variant="ghost" size="sm" className="text-muted-foreground" />}
            >
                {t("pagination.pageOf", { page, pages })}
            </PopoverTrigger>
            <PopoverContent align="end" className="w-52 gap-2">
                <form
                    className="flex items-center gap-2"
                    onSubmit={(event) => {
                        event.preventDefault()
                        go()
                    }}
                >
                    <Input
                        autoFocus
                        inputMode="numeric"
                        aria-label={t("pagination.goTo")}
                        placeholder={`1 - ${pages}`}
                        value={value}
                        onFocus={(event) => event.target.select()}
                        onChange={(event) => setValue(event.target.value.replace(/\D/g, ""))}
                    />
                    <Button type="submit" size="sm" disabled={!value}>
                        {t("pagination.go")}
                    </Button>
                </form>
            </PopoverContent>
        </Popover>
    )
}

export function PaginationBar({
    total,
    limit,
    page,
    onPageChange,
    sticky,
    disabled,
    fetching,
    totalCapped,
}: PaginationBarProps) {
    const { t } = useTranslation("shared")
    const pages = pageCount({ total, limit })
    return (
        <div
            className={cn(
                "flex items-center justify-between pt-3 text-xs",
                sticky && "bg-popover sticky bottom-0 z-10 mt-3 border-t pb-1",
            )}
        >
            <span className="text-muted-foreground">
                {formatNumber(total)}
                {totalCapped ? "+" : ""} {t("pagination.records", { count: total === 1 ? 1 : 2 })}
                {totalCapped ? ` ${t("pagination.cappedHint")}` : ""}
            </span>
            <div className="flex items-center gap-2">
                <Button
                    variant="outline"
                    size="sm"
                    disabled={disabled || page <= 1}
                    onClick={() => onPageChange(page - 1)}
                >
                    {t("pagination.previous")}
                </Button>
                {fetching ? <Spinner className="text-muted-foreground size-3" /> : null}
                <PageJump page={page} pages={pages} disabled={disabled} onPageChange={onPageChange} />
                <Button
                    variant="outline"
                    size="sm"
                    disabled={disabled || page >= pages}
                    onClick={() => onPageChange(page + 1)}
                >
                    {t("pagination.next")}
                </Button>
            </div>
        </div>
    )
}

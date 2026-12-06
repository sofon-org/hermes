// Seletores de data e de data e hora (Popover + Calendar do shadcn) que trocam o input nativo.
// Os valores seguem o formato dos inputs nativos ("aaaa-mm-dd" e "aaaa-mm-ddThh:mm") para não mudar quem já os consome.
import { format, isValid, parse } from "date-fns"
import { CalendarIcon, XIcon } from "lucide-react"
import { type ComponentProps, useState } from "react"
import { useTranslation } from "react-i18next"
import { Button } from "@/components/ui/button"
import { Calendar } from "@/components/ui/calendar"
import { Input } from "@/components/ui/input"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { dateFnsLocale, displayDatePattern } from "@/lib/date-locale"
import { cn } from "@/lib/utils"

const DATE = "yyyy-MM-dd"
const DATE_TIME = "yyyy-MM-dd'T'HH:mm"

const parseValue = (value: string | undefined, pattern: string) => {
    if (!value) return undefined
    const date = parse(value, pattern, new Date())
    return isValid(date) ? date : undefined
}

// Base comum dos dois seletores: locale do idioma ativo, mês e ano no título com setas (padrão do shadcn, sem listas por cima do calendário), dia da semana em uma letra (o nome abreviado não cabe na célula) e anos de 2020 até 5 à frente.
const calendarProps = () =>
    ({
        locale: dateFnsLocale(),
        startMonth: new Date(2020, 0),
        endMonth: new Date(new Date().getFullYear() + 5, 11),
        formatters: { formatWeekdayName: (date) => format(date, "EEEEE", { locale: dateFnsLocale() }).toUpperCase() },
    }) satisfies Partial<ComponentProps<typeof Calendar>>

type TriggerProps = {
    id?: string
    label: string
    empty: boolean
    open: boolean
    invalid?: boolean
    disabled?: boolean
    onClear?: () => void
}

function PickerTrigger({ id, label, empty, open, invalid, disabled, onClear }: TriggerProps) {
    const { t } = useTranslation("shared")
    return (
        <div className="relative">
            <PopoverTrigger
                render={
                    <Button
                        id={id}
                        type="button"
                        variant="outline"
                        aria-expanded={open}
                        aria-invalid={invalid}
                        disabled={disabled}
                        // mesma borda e fundo do Input e do SelectTrigger: o outline usa border-border, mais apagado
                        className={cn(
                            "border-input bg-input/20 dark:bg-input/30 dark:hover:bg-input/50 w-full justify-start font-normal",
                            empty && "text-muted-foreground",
                        )}
                    />
                }
            >
                <CalendarIcon className="text-muted-foreground" />
                <span className="truncate">{label}</span>
            </PopoverTrigger>
            {onClear && !empty && !disabled ? (
                <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    aria-label={t("datePicker.clear")}
                    className="text-muted-foreground absolute top-1/2 right-1 -translate-y-1/2"
                    onClick={onClear}
                >
                    <XIcon />
                </Button>
            ) : null}
        </div>
    )
}

type DatePickerProps = {
    id?: string
    value: string
    onChange: (value: string) => void
    min?: string
    max?: string
    placeholder?: string
    invalid?: boolean
    disabled?: boolean
    clearable?: boolean
}

export function DatePicker({
    id,
    value,
    onChange,
    min,
    max,
    placeholder,
    invalid,
    disabled,
    clearable = true,
}: DatePickerProps) {
    const { t } = useTranslation("shared")
    const [open, setOpen] = useState(false)
    const selected = parseValue(value, DATE)
    const minDate = parseValue(min, DATE)
    const maxDate = parseValue(max, DATE)
    const disabledDays = [minDate && { before: minDate }, maxDate && { after: maxDate }].filter(
        (matcher) => matcher !== undefined,
    )

    return (
        <Popover open={open} onOpenChange={setOpen}>
            <PickerTrigger
                id={id}
                label={selected ? format(selected, displayDatePattern()) : (placeholder ?? t("datePicker.selectDate"))}
                empty={!selected}
                open={open}
                invalid={invalid}
                disabled={disabled}
                onClear={clearable ? () => onChange("") : undefined}
            />
            <PopoverContent align="start" className="w-auto p-0">
                <Calendar
                    mode="single"
                    {...calendarProps()}
                    selected={selected}
                    defaultMonth={selected ?? maxDate}
                    disabled={disabledDays}
                    onSelect={(date) => {
                        onChange(date ? format(date, DATE) : "")
                        setOpen(false)
                    }}
                />
            </PopoverContent>
        </Popover>
    )
}

type DateTimePickerProps = {
    id?: string
    value: string
    onChange: (value: string) => void
    onBlur?: () => void
    placeholder?: string
    invalid?: boolean
    disabled?: boolean
    // Sem campo de hora: escolher o dia grava sempre esta hora ("00:00" para início, "23:59" para fim).
    fixedTime?: string
}

export function DateTimePicker({
    id,
    value,
    onChange,
    onBlur,
    placeholder,
    invalid,
    disabled,
    fixedTime,
}: DateTimePickerProps) {
    const { t } = useTranslation("shared")
    const [open, setOpen] = useState(false)
    const selected = parseValue(value, DATE_TIME)
    const time = fixedTime ?? (selected ? format(selected, "HH:mm") : "00:00")

    const pickDate = (date: Date | undefined) => {
        if (!date) return
        onChange(`${format(date, DATE)}T${time}`)
        if (fixedTime) setOpen(false)
    }

    const pickTime = (next: string) => {
        if (!/^\d{2}:\d{2}$/.test(next)) return
        onChange(`${format(selected ?? new Date(), DATE)}T${next}`)
    }

    return (
        <Popover
            open={open}
            onOpenChange={(next) => {
                setOpen(next)
                if (!next) onBlur?.()
            }}
        >
            <PickerTrigger
                id={id}
                label={
                    selected
                        ? format(selected, fixedTime ? displayDatePattern() : `${displayDatePattern()} HH:mm`)
                        : (placeholder ?? t("datePicker.selectDateTime"))
                }
                empty={!selected}
                open={open}
                invalid={invalid}
                disabled={disabled}
            />
            <PopoverContent align="start" className="w-auto gap-0 p-0">
                <Calendar
                    mode="single"
                    {...calendarProps()}
                    selected={selected}
                    defaultMonth={selected}
                    onSelect={pickDate}
                />
                {fixedTime ? null : (
                    <div className="flex items-center gap-2 border-t p-3">
                        <span className="text-muted-foreground">{t("datePicker.time")}</span>
                        <Input
                            type="time"
                            aria-label={t("datePicker.time")}
                            value={time}
                            onChange={(event) => pickTime(event.target.value)}
                            className="bg-background appearance-none [&::-webkit-calendar-picker-indicator]:hidden [&::-webkit-calendar-picker-indicator]:appearance-none"
                        />
                    </div>
                )}
            </PopoverContent>
        </Popover>
    )
}

type DateRangePickerProps = {
    from: string
    to: string
    onChange: (range: { from: string; to: string }) => void
    invalid?: boolean
    disabled?: boolean
}

// Período em um seletor só, por dias inteiros: grava início às 00:00 e fim às 23:59 ("aaaa-mm-ddThh:mm").
export function DateRangePicker({ from, to, onChange, invalid, disabled }: DateRangePickerProps) {
    const { t } = useTranslation("shared")
    const [open, setOpen] = useState(false)
    const start = parseValue(from, DATE_TIME)
    const end = parseValue(to, DATE_TIME)
    const pattern = displayDatePattern()
    const label = start && end ? `${format(start, pattern)} - ${format(end, pattern)}` : t("datePicker.selectRange")

    return (
        <Popover open={open} onOpenChange={setOpen}>
            <PickerTrigger label={label} empty={!start || !end} open={open} invalid={invalid} disabled={disabled} />
            <PopoverContent align="start" className="w-auto p-0">
                <Calendar
                    mode="range"
                    {...calendarProps()}
                    numberOfMonths={2}
                    selected={start && end ? { from: start, to: end } : undefined}
                    defaultMonth={start}
                    onSelect={(range) => {
                        if (!range?.from) return
                        const last = range.to ?? range.from
                        onChange({ from: `${format(range.from, DATE)}T00:00`, to: `${format(last, DATE)}T23:59` })
                        if (range.to && range.to.getTime() !== range.from.getTime()) setOpen(false)
                    }}
                />
            </PopoverContent>
        </Popover>
    )
}

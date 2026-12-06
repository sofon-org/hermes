// Combobox de formulário (react-hook-form + Popover e Command do shadcn): lista com busca para escolher um item entre
// muitos, onde o Select comum fica incômodo. Mesmo contrato do FormSelectField: `options` são os ids e `labels` o texto.
import { ChevronDownIcon } from "lucide-react"
import { useState } from "react"
import { type Control, Controller, type FieldPath, type FieldValues } from "react-hook-form"
import { useTranslation } from "react-i18next"
import { Button } from "@/components/ui/button"
import { Command, CommandEmpty, CommandInput, CommandItem, CommandList } from "@/components/ui/command"
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { cn } from "@/lib/utils"

type FormComboboxFieldProps<T extends FieldValues> = {
    control: Control<T>
    name: FieldPath<T>
    label: string
    options: readonly string[]
    labels: Record<string, string>
    description?: string
    placeholder?: string
    searchPlaceholder?: string
    emptyText?: string
    disabled?: boolean
}

export function FormComboboxField<T extends FieldValues>({
    control,
    name,
    label,
    options,
    labels,
    description,
    placeholder,
    searchPlaceholder,
    emptyText,
    disabled,
}: FormComboboxFieldProps<T>) {
    const { t } = useTranslation("shared")
    const [open, setOpen] = useState(false)
    return (
        <Controller
            control={control}
            name={name}
            render={({ field, fieldState }) => {
                const selected = field.value ? labels[field.value as string] : undefined
                return (
                    <Field data-invalid={fieldState.invalid}>
                        <FieldLabel htmlFor={field.name}>{label}</FieldLabel>
                        <Popover open={open} onOpenChange={setOpen}>
                            <PopoverTrigger
                                render={
                                    <Button
                                        id={field.name}
                                        type="button"
                                        variant="outline"
                                        role="combobox"
                                        aria-expanded={open}
                                        aria-invalid={fieldState.invalid}
                                        disabled={disabled}
                                        className="w-full justify-between font-normal"
                                    />
                                }
                            >
                                <span className={cn("truncate", !selected && "text-muted-foreground")}>
                                    {selected ?? placeholder ?? t("combobox.choose")}
                                </span>
                                <ChevronDownIcon className="text-muted-foreground pointer-events-none size-3.5" />
                            </PopoverTrigger>
                            <PopoverContent align="start" className="w-(--anchor-width) gap-0 p-0">
                                <Command className="gap-1.5 p-1.5">
                                    <CommandInput placeholder={searchPlaceholder ?? t("filter.searchPlaceholder")} />
                                    <CommandList>
                                        <CommandEmpty>{emptyText ?? t("filter.empty")}</CommandEmpty>
                                        {options.map((option) => (
                                            <CommandItem
                                                key={option}
                                                value={labels[option] ?? option}
                                                data-checked={field.value === option}
                                                onSelect={() => {
                                                    field.onChange(option)
                                                    setOpen(false)
                                                }}
                                            >
                                                <span className="truncate">{labels[option]}</span>
                                            </CommandItem>
                                        ))}
                                    </CommandList>
                                </Command>
                            </PopoverContent>
                        </Popover>
                        {description ? <FieldDescription>{description}</FieldDescription> : null}
                        {fieldState.invalid ? <FieldError errors={[fieldState.error]} /> : null}
                    </Field>
                )
            }}
        />
    )
}

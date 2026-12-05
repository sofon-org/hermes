// Select de formulário sobre um enum (react-hook-form + Select do shadcn); `items` faz o trigger fechado mostrar o rótulo.
import type { ReactNode } from "react"
import { type Control, Controller, type FieldPath, type FieldValues } from "react-hook-form"
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"

type FormSelectFieldProps<T extends FieldValues> = {
    control: Control<T>
    name: FieldPath<T>
    label: string
    options: readonly string[]
    labels: Record<string, string>
    description?: string
    placeholder?: string
    disabled?: boolean
    // Botão ao lado do select (ex: criar um item novo)
    action?: ReactNode
}

export function FormSelectField<T extends FieldValues>({
    control,
    name,
    label,
    options,
    labels,
    description,
    placeholder,
    disabled,
    action,
}: FormSelectFieldProps<T>) {
    return (
        <Controller
            control={control}
            name={name}
            render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                    <FieldLabel htmlFor={field.name}>{label}</FieldLabel>
                    <div className="flex items-center gap-2">
                        <Select
                            items={labels}
                            value={(field.value as string) || null}
                            onValueChange={(value) => field.onChange(value ?? "")}
                            disabled={disabled}
                        >
                            <SelectTrigger id={field.name} className="w-full" aria-invalid={fieldState.invalid}>
                                <SelectValue placeholder={placeholder} />
                            </SelectTrigger>
                            <SelectContent>
                                {options.map((option) => (
                                    <SelectItem key={option} value={option}>
                                        {labels[option]}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                        {action}
                    </div>
                    {description ? <FieldDescription>{description}</FieldDescription> : null}
                    {fieldState.invalid ? <FieldError errors={[fieldState.error]} /> : null}
                </Field>
            )}
        />
    )
}

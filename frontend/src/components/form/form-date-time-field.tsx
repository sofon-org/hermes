// Campo de data e hora de formulário (react-hook-form + DateTimePicker) com rótulo, ajuda e mensagem de erro.
import { type Control, Controller, type FieldPath, type FieldValues } from "react-hook-form"
import { DateTimePicker } from "@/components/shared/pickers/date-picker"
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field"

type FormDateTimeFieldProps<T extends FieldValues> = {
    control: Control<T>
    name: FieldPath<T>
    label: string
    description?: string
    disabled?: boolean
}

export function FormDateTimeField<T extends FieldValues>({
    control,
    name,
    label,
    description,
    disabled,
}: FormDateTimeFieldProps<T>) {
    return (
        <Controller
            control={control}
            name={name}
            render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                    <FieldLabel htmlFor={field.name}>{label}</FieldLabel>
                    <DateTimePicker
                        id={field.name}
                        value={String(field.value ?? "")}
                        onChange={field.onChange}
                        onBlur={field.onBlur}
                        disabled={disabled}
                        invalid={fieldState.invalid}
                    />
                    {description ? <FieldDescription>{description}</FieldDescription> : null}
                    {fieldState.invalid ? <FieldError errors={[fieldState.error]} /> : null}
                </Field>
            )}
        />
    )
}

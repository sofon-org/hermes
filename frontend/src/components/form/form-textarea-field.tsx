// Campo de texto longo de formulário (react-hook-form + Field do shadcn) com rótulo, ajuda e mensagem de erro.
import { type Control, Controller, type FieldPath, type FieldValues } from "react-hook-form"
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field"
import { Textarea } from "@/components/ui/textarea"
import { cn } from "@/lib/utils"

type FormTextareaFieldProps<T extends FieldValues> = {
    control: Control<T>
    name: FieldPath<T>
    label: string
    description?: string
    placeholder?: string
    className?: string
    disabled?: boolean
}

export function FormTextareaField<T extends FieldValues>({
    control,
    name,
    label,
    description,
    placeholder,
    className,
    disabled,
}: FormTextareaFieldProps<T>) {
    return (
        <Controller
            control={control}
            name={name}
            render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                    <FieldLabel htmlFor={field.name}>{label}</FieldLabel>
                    <Textarea
                        id={field.name}
                        name={field.name}
                        ref={field.ref}
                        value={String(field.value ?? "")}
                        onChange={field.onChange}
                        onBlur={field.onBlur}
                        placeholder={placeholder}
                        disabled={disabled}
                        aria-invalid={fieldState.invalid}
                        className={cn("max-h-64 overflow-y-auto", className)}
                    />
                    {description ? <FieldDescription>{description}</FieldDescription> : null}
                    {fieldState.invalid ? <FieldError errors={[fieldState.error]} /> : null}
                </Field>
            )}
        />
    )
}

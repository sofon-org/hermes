// Campo de texto de formulário (react-hook-form + Field do shadcn) com rótulo, ajuda e mensagem de erro.
import { type Control, Controller, type FieldPath, type FieldValues } from "react-hook-form"
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"

type FormTextFieldProps<T extends FieldValues> = {
    control: Control<T>
    name: FieldPath<T>
    label: string
    description?: string
    placeholder?: string
    type?: "text" | "password"
    inputMode?: "text" | "numeric"
    autoComplete?: string
    disabled?: boolean
    // descarta tudo que não é dígito ao digitar ou colar (ex: números de telefone)
    digitsOnly?: boolean
}

export function FormTextField<T extends FieldValues>({
    control,
    name,
    label,
    description,
    placeholder,
    type = "text",
    inputMode,
    autoComplete = "off",
    disabled,
    digitsOnly,
}: FormTextFieldProps<T>) {
    return (
        <Controller
            control={control}
            name={name}
            render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                    <FieldLabel htmlFor={field.name}>{label}</FieldLabel>
                    <Input
                        id={field.name}
                        name={field.name}
                        ref={field.ref}
                        value={String(field.value ?? "")}
                        onChange={(event) => field.onChange(digitsOnly ? event.target.value.replace(/\D/g, "") : event)}
                        onBlur={field.onBlur}
                        type={type}
                        inputMode={inputMode}
                        placeholder={placeholder}
                        autoComplete={autoComplete}
                        disabled={disabled}
                        aria-invalid={fieldState.invalid}
                    />
                    {description ? (
                        <FieldDescription className="whitespace-pre-line">{description}</FieldDescription>
                    ) : null}
                    {fieldState.invalid ? <FieldError errors={[fieldState.error]} /> : null}
                </Field>
            )}
        />
    )
}

// Interruptor de formulário (react-hook-form + Switch do shadcn) com rótulo e ajuda ao lado.
import { type Control, Controller, type FieldPath, type FieldValues } from "react-hook-form"
import { Field, FieldContent, FieldDescription, FieldLabel } from "@/components/ui/field"
import { Switch } from "@/components/ui/switch"

type FormSwitchFieldProps<T extends FieldValues> = {
    control: Control<T>
    name: FieldPath<T>
    label: string
    description?: string
    disabled?: boolean
}

export function FormSwitchField<T extends FieldValues>({
    control,
    name,
    label,
    description,
    disabled,
}: FormSwitchFieldProps<T>) {
    return (
        <Controller
            control={control}
            name={name}
            render={({ field }) => (
                <Field orientation="horizontal">
                    <FieldContent>
                        <FieldLabel htmlFor={field.name}>{label}</FieldLabel>
                        {description ? <FieldDescription>{description}</FieldDescription> : null}
                    </FieldContent>
                    <Switch
                        id={field.name}
                        checked={Boolean(field.value)}
                        onCheckedChange={field.onChange}
                        disabled={disabled}
                    />
                </Field>
            )}
        />
    )
}

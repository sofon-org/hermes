// Dialog de criar e editar grupo de tronco (react-hook-form + zod): nome e troncos em ordem de failover.
import { zodResolver } from "@hookform/resolvers/zod"
import { Controller, useForm } from "react-hook-form"
import { FormSelectField } from "@/components/form/form-select-field"
import { FormTextField } from "@/components/form/form-text-field"
import { DialogScrollArea } from "@/components/shared/dialogs/dialog-scroll-area"
import { Button } from "@/components/ui/button"
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog"
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field"
import {
    type TrunkGroupForm,
    trunkGroupFormSchema,
    trunkGroupOrderingLabels,
    trunkGroupOrderings,
    trunkGroupToForm,
    useAllTrunks,
} from "@/hooks/use-trunk-groups"
import { TrunkOrderPicker } from "./trunk-order-picker"
import type { TrunkGroupFormDialogProps } from "./types"

export function TrunkGroupFormDialog(props: TrunkGroupFormDialogProps) {
    const { open, onOpenChange, group } = props
    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="flex max-h-[90vh] flex-col overflow-hidden! sm:max-w-lg">
                <DialogHeader>
                    <DialogTitle>{group ? "Editar grupo" : "Novo grupo de tronco"}</DialogTitle>
                    <DialogDescription>
                        A chamada tenta os troncos em ordem e passa ao próximo se um falhar.
                    </DialogDescription>
                </DialogHeader>
                <TrunkGroupFormBody {...props} />
            </DialogContent>
        </Dialog>
    )
}

// Montado só com o dialog aberto, então cada abertura começa com o formulário limpo.
function TrunkGroupFormBody(props: TrunkGroupFormDialogProps) {
    const { onOpenChange, group } = props
    const { trunks, loading } = useAllTrunks()
    const {
        control,
        handleSubmit,
        formState: { isSubmitting },
    } = useForm<TrunkGroupForm>({
        resolver: zodResolver(trunkGroupFormSchema),
        defaultValues: trunkGroupToForm(group),
    })

    const onSubmit = async (values: TrunkGroupForm) => {
        const ok = props.group === null ? await props.onCreate(values) : await props.onUpdate(values)
        if (ok) onOpenChange(false)
    }

    return (
        <form onSubmit={handleSubmit(onSubmit)} className="contents" noValidate>
            <DialogScrollArea>
                <FieldGroup className="in-data-[has-overflow-y]:pr-3">
                    <FormTextField control={control} name="name" label="Nome" placeholder="Ex: Fixo BR" />
                    <FormSelectField
                        control={control}
                        name="ordering"
                        label="Ordenação"
                        options={trunkGroupOrderings}
                        labels={trunkGroupOrderingLabels}
                        description="Ordem manual segue a lista abaixo. Menor custo ordena pela tarifa do destino: troncos sem tarifa vão para o fim, na ordem manual. Aleatório sorteia a ordem a cada chamada."
                    />
                    <Controller
                        control={control}
                        name="trunkIds"
                        render={({ field, fieldState }) => (
                            <Field data-invalid={fieldState.invalid}>
                                <FieldLabel>Troncos</FieldLabel>
                                <TrunkOrderPicker
                                    value={field.value}
                                    onChange={field.onChange}
                                    trunks={trunks}
                                    loading={loading}
                                    invalid={fieldState.invalid}
                                />
                                <FieldDescription>
                                    De 1 a 20 troncos. Na ordem manual, o primeiro da lista é tentado antes.
                                </FieldDescription>
                                {fieldState.invalid ? <FieldError errors={[fieldState.error]} /> : null}
                            </Field>
                        )}
                    />
                </FieldGroup>
            </DialogScrollArea>
            <DialogFooter>
                <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={isSubmitting}>
                    Cancelar
                </Button>
                <Button type="submit" disabled={isSubmitting}>
                    {isSubmitting ? "Salvando..." : "Salvar"}
                </Button>
            </DialogFooter>
        </form>
    )
}

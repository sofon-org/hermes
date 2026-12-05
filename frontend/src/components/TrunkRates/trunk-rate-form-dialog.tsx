// Dialog de criar e editar tarifa (react-hook-form + zod): prefixo, custo por minuto, taxa por discagem e cobrança (mínimo/incremento, como 30/6).
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { FormTextField } from "@/components/form/form-text-field"
import { Button } from "@/components/ui/button"
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog"
import { FieldGroup } from "@/components/ui/field"
import { type TrunkRateForm, trunkRateFormSchema, trunkRateToForm } from "@/hooks/use-trunk-rates"
import type { TrunkRateFormDialogProps } from "./types"

export function TrunkRateFormDialog(props: TrunkRateFormDialogProps) {
    const { open, onOpenChange, rate } = props
    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-md">
                <DialogHeader>
                    <DialogTitle>{rate ? "Editar tarifa" : "Nova tarifa"}</DialogTitle>
                    <DialogDescription>Vale o prefixo mais longo que casar com o destino da chamada.</DialogDescription>
                </DialogHeader>
                <TrunkRateFormBody {...props} />
            </DialogContent>
        </Dialog>
    )
}

// Montado só com o dialog aberto, então cada abertura começa com o formulário limpo.
function TrunkRateFormBody(props: TrunkRateFormDialogProps) {
    const { onOpenChange, rate } = props
    const {
        control,
        handleSubmit,
        formState: { isSubmitting },
    } = useForm<TrunkRateForm>({ resolver: zodResolver(trunkRateFormSchema), defaultValues: trunkRateToForm(rate) })

    const onSubmit = async (values: TrunkRateForm) => {
        const ok = props.rate === null ? await props.onCreate(values) : await props.onUpdate(values)
        if (ok) onOpenChange(false)
    }

    return (
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="contents">
            <FieldGroup>
                <FormTextField
                    control={control}
                    name="prefix"
                    label="Prefixo"
                    placeholder="Ex: 5511"
                    inputMode="numeric"
                    description="Dígitos do destino em E.164, sem o +."
                />
                <FormTextField
                    control={control}
                    name="costPerMinute"
                    label="Custo por minuto (R$)"
                    placeholder="Ex: 0,045"
                    description="Até 6 casas decimais."
                />
                <FormTextField
                    control={control}
                    name="connectionFee"
                    label="Custo por discagem (R$)"
                    placeholder="Ex: 0,01"
                    description="Taxa fixa por chamada atendida, somada ao custo por minuto. 0 se não houver."
                />
                <div className="grid grid-cols-2 gap-3">
                    <FormTextField
                        control={control}
                        name="minSeconds"
                        label="Mínimo (segundos)"
                        inputMode="numeric"
                        description="Cobra no mínimo isto. 0 = sem mínimo."
                    />
                    <FormTextField
                        control={control}
                        name="incrementSeconds"
                        label="Incremento (segundos)"
                        inputMode="numeric"
                        description="Depois do mínimo, de quanto em quanto cobra."
                    />
                </div>
            </FieldGroup>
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

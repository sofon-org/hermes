// Dialog de criar e editar tarifa (react-hook-form + zod): prefixo, custo por minuto, taxa por discagem e cobrança (mínimo/incremento, como 30/6).
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { useTranslation } from "react-i18next"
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
    const { t } = useTranslation("rates")
    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-md">
                <DialogHeader>
                    <DialogTitle>{rate ? t("dialog.titleEdit") : t("dialog.titleNew")}</DialogTitle>
                    <DialogDescription>{t("dialog.description")}</DialogDescription>
                </DialogHeader>
                <TrunkRateFormBody {...props} />
            </DialogContent>
        </Dialog>
    )
}

// Montado só com o dialog aberto, então cada abertura começa com o formulário limpo.
function TrunkRateFormBody(props: TrunkRateFormDialogProps) {
    const { onOpenChange, rate } = props
    const { t } = useTranslation("rates")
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
                    label={t("form.prefix")}
                    placeholder={t("form.prefixPlaceholder")}
                    inputMode="numeric"
                    description={t("form.prefixDescription")}
                />
                <FormTextField
                    control={control}
                    name="costPerMinute"
                    label={t("form.costPerMinute")}
                    placeholder={t("form.costPerMinutePlaceholder")}
                    description={t("form.costPerMinuteDescription")}
                />
                <FormTextField
                    control={control}
                    name="connectionFee"
                    label={t("form.connectionFee")}
                    placeholder={t("form.connectionFeePlaceholder")}
                    description={t("form.connectionFeeDescription")}
                />
                <div className="grid grid-cols-2 gap-3">
                    <FormTextField
                        control={control}
                        name="minSeconds"
                        label={t("form.minSeconds")}
                        inputMode="numeric"
                        description={t("form.minSecondsDescription")}
                    />
                    <FormTextField
                        control={control}
                        name="incrementSeconds"
                        label={t("form.incrementSeconds")}
                        inputMode="numeric"
                        description={t("form.incrementSecondsDescription")}
                    />
                </div>
            </FieldGroup>
            <DialogFooter>
                <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={isSubmitting}>
                    {t("dialog.cancel")}
                </Button>
                <Button type="submit" disabled={isSubmitting}>
                    {isSubmitting ? t("dialog.saving") : t("dialog.save")}
                </Button>
            </DialogFooter>
        </form>
    )
}

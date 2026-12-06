// Dialog de criar e editar tronco (react-hook-form + zod). Usuário, realm e senha só aparecem no tipo REGISTER.
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm, useWatch } from "react-hook-form"
import { useTranslation } from "react-i18next"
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
import { FieldGroup } from "@/components/ui/field"
import {
    type TrunkForm,
    trunkAuthTypeLabels,
    trunkAuthTypes,
    trunkFormSchema,
    trunkNumberFormatLabels,
    trunkNumberFormats,
    trunkStatuses,
    trunkStatusLabels,
    trunkToForm,
    trunkTransportLabels,
    trunkTransports,
} from "@/hooks/use-trunks"
import type { TrunkFormDialogProps } from "./types"

export function TrunkFormDialog(props: TrunkFormDialogProps) {
    const { open, onOpenChange, trunk } = props
    const { t } = useTranslation("trunks")
    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="flex max-h-[90vh] flex-col overflow-hidden! sm:max-w-lg">
                <DialogHeader>
                    <DialogTitle>{trunk ? t("dialog.titleEdit") : t("dialog.titleNew")}</DialogTitle>
                    <DialogDescription>
                        {trunk ? t("dialog.descriptionEdit") : t("dialog.descriptionNew")}
                    </DialogDescription>
                </DialogHeader>
                <TrunkFormBody {...props} />
            </DialogContent>
        </Dialog>
    )
}

// Montado só com o dialog aberto, então cada abertura começa com o formulário limpo.
function TrunkFormBody(props: TrunkFormDialogProps) {
    const { onOpenChange, trunk } = props
    const { t } = useTranslation("trunks")
    const {
        control,
        handleSubmit,
        formState: { isSubmitting },
    } = useForm<TrunkForm>({
        resolver: zodResolver(trunkFormSchema(trunk === null)),
        defaultValues: trunkToForm(trunk),
    })
    const authType = useWatch({ control, name: "authType" })

    const onSubmit = async (values: TrunkForm) => {
        const ok = props.trunk === null ? await props.onCreate(values) : await props.onUpdate(values)
        if (ok) onOpenChange(false)
    }

    return (
        <form onSubmit={handleSubmit(onSubmit)} className="contents" noValidate>
            <DialogScrollArea>
                <FieldGroup className="in-data-[has-overflow-y]:pr-3">
                    <FormTextField
                        control={control}
                        name="name"
                        label={t("form.name")}
                        placeholder={t("form.namePlaceholder")}
                    />
                    <FormSelectField
                        control={control}
                        name="authType"
                        label={t("form.authType")}
                        options={trunkAuthTypes}
                        labels={trunkAuthTypeLabels()}
                    />
                    <div className="grid grid-cols-[1fr_6rem_6rem] gap-3">
                        <FormTextField
                            control={control}
                            name="host"
                            label={t("form.host")}
                            placeholder={t("form.hostPlaceholder")}
                        />
                        <FormTextField control={control} name="port" label={t("form.port")} inputMode="numeric" />
                        <FormSelectField
                            control={control}
                            name="transport"
                            label={t("form.transport")}
                            options={trunkTransports}
                            labels={trunkTransportLabels}
                        />
                    </div>
                    {authType === "register" ? (
                        <>
                            <FormTextField
                                control={control}
                                name="username"
                                label={t("form.username")}
                                autoComplete="off"
                            />
                            <FormTextField
                                control={control}
                                name="authRealm"
                                label={t("form.realm")}
                                description={t("form.realmDescription")}
                            />
                            <FormTextField
                                control={control}
                                name="password"
                                label={t("form.password")}
                                type="password"
                                autoComplete="new-password"
                                description={trunk ? t("form.passwordKeep") : undefined}
                            />
                        </>
                    ) : null}
                    <FormSelectField
                        control={control}
                        name="numberFormat"
                        label={t("form.numberFormat")}
                        options={trunkNumberFormats}
                        labels={trunkNumberFormatLabels()}
                        description={t("form.numberFormatDescription")}
                    />
                    <FormTextField
                        control={control}
                        name="techPrefix"
                        label={t("form.techPrefix")}
                        inputMode="numeric"
                        description={t("form.techPrefixDescription")}
                    />
                    <FormTextField
                        control={control}
                        name="inboundAddress"
                        label={t("form.inboundAddress")}
                        description={t("form.inboundAddressDescription")}
                    />
                    {trunk ? (
                        <FormSelectField
                            control={control}
                            name="status"
                            label={t("form.status")}
                            options={trunkStatuses}
                            labels={trunkStatusLabels()}
                        />
                    ) : null}
                </FieldGroup>
            </DialogScrollArea>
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

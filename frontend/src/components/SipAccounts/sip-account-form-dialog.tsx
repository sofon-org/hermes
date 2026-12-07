// Dialog de criar e editar conta SIP (react-hook-form + zod). Usuário e tipo de autenticação não mudam depois de criada.
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm, useWatch } from "react-hook-form"
import { useTranslation } from "react-i18next"
import { FormSelectField } from "@/components/form/form-select-field"
import { FormSwitchField } from "@/components/form/form-switch-field"
import { FormTextField } from "@/components/form/form-text-field"
import { FormTextareaField } from "@/components/form/form-textarea-field"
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
import { useAuth } from "@/hooks/use-auth"
import { useDidOptions } from "@/hooks/use-dids"
import {
    NONE,
    type SipAccountForm,
    sipAccountFormSchema,
    sipAccountToForm,
    sipAuthTypeLabels,
    sipAuthTypes,
} from "@/hooks/use-sip-accounts"
import { useRoutePlanOptions } from "@/hooks/use-tenants"
import type { SipAccountFormDialogProps } from "./types"

export function SipAccountFormDialog(props: SipAccountFormDialogProps) {
    const { open, onOpenChange, account } = props
    const { t } = useTranslation("sipAccounts")
    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="flex max-h-[90vh] flex-col overflow-hidden! sm:max-w-lg">
                <DialogHeader>
                    <DialogTitle>{account ? t("form.editTitle") : t("form.newTitle")}</DialogTitle>
                    <DialogDescription>
                        {account ? t("form.editDescription") : t("form.newDescription")}
                    </DialogDescription>
                </DialogHeader>
                <SipAccountFormBody {...props} />
            </DialogContent>
        </Dialog>
    )
}

// Montado só com o dialog aberto, então cada abertura começa com o formulário limpo.
function SipAccountFormBody(props: SipAccountFormDialogProps) {
    const { onOpenChange, account, tenantId } = props
    const { t } = useTranslation("sipAccounts")
    const { isSuperAdmin } = useAuth()
    const plans = useRoutePlanOptions()
    const dids = useDidOptions(tenantId)
    const {
        control,
        handleSubmit,
        formState: { isSubmitting },
    } = useForm<SipAccountForm>({
        resolver: zodResolver(sipAccountFormSchema),
        defaultValues: sipAccountToForm(account, isSuperAdmin),
    })
    const authType = useWatch({ control, name: "authType" })

    const onSubmit = async (values: SipAccountForm) => {
        const ok = props.account === null ? await props.onCreate(values) : await props.onUpdate(values)
        if (ok) onOpenChange(false)
    }

    const planLabels = { [NONE]: t("form.tenantPlan"), ...plans.labels }
    const didLabels = { [NONE]: t("form.noDid"), ...dids.labels }

    return (
        <form onSubmit={handleSubmit(onSubmit)} className="contents" noValidate>
            <DialogScrollArea>
                <FieldGroup className="in-data-[has-overflow-y]:pr-3">
                    <div className="grid grid-cols-[1fr_6rem] gap-3">
                        <FormTextField
                            control={control}
                            name="username"
                            label={t("form.username")}
                            placeholder="1001"
                            disabled={account !== null}
                        />
                        <FormTextField
                            control={control}
                            name="areaCode"
                            label={t("form.areaCode")}
                            inputMode="numeric"
                            placeholder="11"
                        />
                    </div>
                    <FormSelectField
                        control={control}
                        name="authType"
                        label={t("form.authentication")}
                        options={sipAuthTypes}
                        labels={sipAuthTypeLabels}
                        disabled={account !== null}
                    />
                    {authType === "ip" ? (
                        <FormTextareaField
                            control={control}
                            name="addresses"
                            label={t("form.addresses")}
                            placeholder={"203.0.113.10\n203.0.113.11"}
                            description={t("form.addressesHint")}
                        />
                    ) : null}
                    <div className="grid grid-cols-2 gap-3">
                        <FormTextField
                            control={control}
                            name="maxInbound"
                            label={t("form.maxInbound")}
                            inputMode="numeric"
                            placeholder={t("form.tenantDefault")}
                        />
                        <FormTextField
                            control={control}
                            name="maxOutbound"
                            label={t("form.maxOutbound")}
                            inputMode="numeric"
                            placeholder={t("form.tenantDefault")}
                        />
                    </div>
                    {isSuperAdmin ? (
                        <div className="grid grid-cols-2 gap-3">
                            <FormTextField
                                control={control}
                                name="maxCps"
                                label={t("form.maxCps")}
                                inputMode="numeric"
                                placeholder={t("form.tenantDefault")}
                            />
                            <FormTextField
                                control={control}
                                name="maxCallsPerMinute"
                                label={t("form.maxCallsPerMinute")}
                                inputMode="numeric"
                                placeholder={t("form.tenantDefault")}
                                description={t("form.maxCallsPerMinuteHint")}
                            />
                            <FormTextField
                                control={control}
                                name="maxDailyMinutes"
                                label={t("form.maxDailyMinutes")}
                                inputMode="numeric"
                                placeholder={t("form.tenantDefault")}
                                description={t("form.maxDailyMinutesHint")}
                            />
                        </div>
                    ) : null}
                    <FormSelectField
                        control={control}
                        name="routePlanId"
                        label={t("form.routePlan")}
                        options={[NONE, ...plans.ids]}
                        labels={planLabels}
                        disabled={plans.loading}
                        description={t("form.routePlanHint")}
                    />
                    <FormSelectField
                        control={control}
                        name="callerIdDidId"
                        label={t("form.callerIdDid")}
                        options={[NONE, ...dids.ids]}
                        labels={didLabels}
                        disabled={dids.loading}
                        description={t("form.callerIdDidHint")}
                    />
                    <FormSwitchField
                        control={control}
                        name="allowExternalCallerId"
                        label={t("form.allowExternalCallerId")}
                        description={t("form.allowExternalCallerIdHint")}
                    />
                    {isSuperAdmin ? (
                        <FormTextareaField
                            control={control}
                            name="blockedPrefixes"
                            label={t("form.blockedPrefixes")}
                            description={t("form.blockedPrefixesHint")}
                            placeholder={t("form.blockedPrefixesPlaceholder")}
                        />
                    ) : null}
                    {isSuperAdmin ? (
                        <FormTextareaField
                            control={control}
                            name="internalNote"
                            label={t("form.internalNote")}
                            description={t("form.internalNoteHint")}
                            placeholder={t("form.internalNotePlaceholder")}
                        />
                    ) : null}
                </FieldGroup>
            </DialogScrollArea>
            <DialogFooter>
                <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={isSubmitting}>
                    {t("form.cancel")}
                </Button>
                <Button type="submit" disabled={isSubmitting}>
                    {isSubmitting ? t("form.saving") : t("form.save")}
                </Button>
            </DialogFooter>
        </form>
    )
}

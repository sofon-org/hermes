// Dialog de criar e editar tenant (react-hook-form + zod). O domínio SIP não muda depois que o tenant tem contas (o backend responde 409).
import { zodResolver } from "@hookform/resolvers/zod"
import { useMemo } from "react"
import { useForm } from "react-hook-form"
import { useTranslation } from "react-i18next"
import { FormComboboxField } from "@/components/form/form-combobox-field"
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
import { useSystemSettings } from "@/hooks/use-system-settings"
import { type TenantForm, tenantFormSchema, tenantToForm, useRoutePlanOptions } from "@/hooks/use-tenants"
import { timeZoneIds, timeZoneLabels } from "@/lib/time-zone"
import type { TenantFormDialogProps } from "./types"

export function TenantFormDialog(props: TenantFormDialogProps) {
    const { open, onOpenChange, tenant } = props
    const { t } = useTranslation("tenants")
    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="flex max-h-[90vh] flex-col overflow-hidden! sm:max-w-lg">
                <DialogHeader>
                    <DialogTitle>{tenant ? t("form.titleEdit") : t("form.titleNew")}</DialogTitle>
                    <DialogDescription>
                        {tenant ? t("form.descriptionEdit") : t("form.descriptionNew")}
                    </DialogDescription>
                </DialogHeader>
                <TenantFormBody {...props} />
            </DialogContent>
        </Dialog>
    )
}

// Montado só com o dialog aberto, então cada abertura começa com o formulário limpo.
function TenantFormBody(props: TenantFormDialogProps) {
    const { onOpenChange, tenant } = props
    const { t } = useTranslation("tenants")
    // listas de fusos montadas uma vez por abertura (a lista do navegador tem uns 400 itens); os nomes seguem o idioma
    const timeZoneOptions = useMemo(() => timeZoneIds(), [])
    const timeZoneNames = useMemo(() => timeZoneLabels(), [])
    const plans = useRoutePlanOptions()
    const settings = useSystemSettings()
    const {
        control,
        handleSubmit,
        formState: { isSubmitting },
    } = useForm<TenantForm>({
        resolver: zodResolver(tenantFormSchema),
        // tenant novo já vem com o plano de rotas padrão do servidor (primeiro acesso)
        defaultValues: {
            ...tenantToForm(tenant, true),
            ...(tenant === null && settings.defaultRoutePlanId ? { routePlanId: settings.defaultRoutePlanId } : {}),
        },
    })

    const onSubmit = async (values: TenantForm) => {
        const ok = props.tenant === null ? await props.onCreate(values) : await props.onUpdate(values)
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
                    <FormTextField
                        control={control}
                        name="sipDomain"
                        label={t("form.sipDomain")}
                        placeholder={
                            settings.sipBaseDomain
                                ? t("form.sipDomainPlaceholder", { base: settings.sipBaseDomain })
                                : t("form.sipDomainPlaceholderExample")
                        }
                    />
                    <div className="grid grid-cols-2 gap-3">
                        <FormTextField
                            control={control}
                            name="maxInbound"
                            label={t("form.maxInbound")}
                            inputMode="numeric"
                        />
                        <FormTextField
                            control={control}
                            name="maxOutbound"
                            label={t("form.maxOutbound")}
                            inputMode="numeric"
                        />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                        <FormTextField
                            control={control}
                            name="maxCps"
                            label={t("form.maxCps")}
                            inputMode="numeric"
                            description={t("form.maxCpsHint")}
                        />
                        <FormTextField
                            control={control}
                            name="maxCallsPerMinute"
                            label={t("form.maxCallsPerMinute")}
                            inputMode="numeric"
                            placeholder={t("form.serverDefault")}
                            description={t("form.maxCallsPerMinuteHint")}
                        />
                    </div>
                    <FormTextField
                        control={control}
                        name="maxDailyMinutes"
                        label={t("form.maxDailyMinutes")}
                        inputMode="numeric"
                        placeholder={t("form.noCap")}
                        description={t("form.maxDailyMinutesHint")}
                    />
                    <FormSelectField
                        control={control}
                        name="routePlanId"
                        label={t("form.routePlan")}
                        options={plans.ids}
                        labels={plans.labels}
                        placeholder={plans.loading ? t("form.loading") : t("form.routePlanPlaceholder")}
                        disabled={plans.loading}
                    />
                    <FormComboboxField
                        control={control}
                        name="timezone"
                        label={t("form.timezone")}
                        options={timeZoneOptions}
                        labels={timeZoneNames}
                        searchPlaceholder={t("form.timezoneSearch")}
                        description={t("form.timezoneDescription")}
                    />
                    <FormSwitchField
                        control={control}
                        name="allowInternational"
                        label={t("form.allowInternational")}
                        description={t("form.allowInternationalHint")}
                    />
                    <FormTextareaField
                        control={control}
                        name="blockedPrefixes"
                        label={t("form.blockedPrefixes")}
                        description={t("form.blockedPrefixesHint")}
                        placeholder={t("form.blockedPrefixesPlaceholder")}
                    />
                    <FormTextField
                        control={control}
                        name="ixcContractId"
                        label={t("form.ixcContract")}
                        inputMode="numeric"
                        description={t("form.ixcContractDescription")}
                    />
                    <FormTextareaField
                        control={control}
                        name="internalNote"
                        label={t("form.internalNote")}
                        description={t("form.internalNoteDescription")}
                        placeholder={t("form.internalNotePlaceholder")}
                    />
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

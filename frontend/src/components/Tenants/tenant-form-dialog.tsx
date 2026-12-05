// Dialog de criar e editar tenant (react-hook-form + zod). O domínio SIP não muda depois que o tenant tem contas (o backend responde 409).
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { FormComboboxField } from "@/components/form/form-combobox-field"
import { FormSelectField } from "@/components/form/form-select-field"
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

// listas de fusos montadas uma vez (a lista do navegador tem uns 400 itens)
const timeZoneOptions = timeZoneIds()
const timeZoneNames = timeZoneLabels()

export function TenantFormDialog(props: TenantFormDialogProps) {
    const { open, onOpenChange, tenant } = props
    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="flex max-h-[90vh] flex-col overflow-hidden! sm:max-w-lg">
                <DialogHeader>
                    <DialogTitle>{tenant ? "Editar tenant" : "Novo tenant"}</DialogTitle>
                    <DialogDescription>
                        {tenant
                            ? "O domínio SIP não muda depois que o tenant tem contas SIP."
                            : "Empresa cliente com domínio SIP próprio, limites de canais e plano de rotas."}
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
                    <FormTextField control={control} name="name" label="Nome" placeholder="Ex: Empresa X" />
                    <FormTextField
                        control={control}
                        name="sipDomain"
                        label="Domínio SIP"
                        placeholder={
                            settings.sipBaseDomain
                                ? `empresax.${settings.sipBaseDomain}`
                                : "empresax.sip.exemplo.com.br"
                        }
                    />
                    <div className="grid grid-cols-2 gap-3">
                        <FormTextField
                            control={control}
                            name="maxInbound"
                            label="Canais de entrada"
                            inputMode="numeric"
                        />
                        <FormTextField
                            control={control}
                            name="maxOutbound"
                            label="Canais de saída"
                            inputMode="numeric"
                        />
                    </div>
                    <FormSelectField
                        control={control}
                        name="routePlanId"
                        label="Plano de rotas"
                        options={plans.ids}
                        labels={plans.labels}
                        placeholder={plans.loading ? "Carregando..." : "Escolha o plano"}
                        disabled={plans.loading}
                    />
                    <FormComboboxField
                        control={control}
                        name="timezone"
                        label="Fuso horário"
                        options={timeZoneOptions}
                        labels={timeZoneNames}
                        searchPlaceholder="Buscar fuso..."
                        description="Define o horário das chamadas no portal e nos relatórios da empresa."
                    />
                    <FormTextField
                        control={control}
                        name="ixcContractId"
                        label="Contrato IXC"
                        inputMode="numeric"
                        description="Número do contrato no IXC. Opcional."
                    />
                    <FormTextareaField
                        control={control}
                        name="internalNote"
                        label="Observação interna"
                        description="Só a equipe do provedor vê. A empresa cliente não."
                        placeholder="Ex: contrato negociado, contato do responsável..."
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

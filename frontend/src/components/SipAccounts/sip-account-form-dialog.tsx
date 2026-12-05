// Dialog de criar e editar conta SIP (react-hook-form + zod). Usuário e tipo de autenticação não mudam depois de criada.
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm, useWatch } from "react-hook-form"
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
    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="flex max-h-[90vh] flex-col overflow-hidden! sm:max-w-lg">
                <DialogHeader>
                    <DialogTitle>{account ? "Editar conta SIP" : "Nova conta SIP"}</DialogTitle>
                    <DialogDescription>
                        {account
                            ? "Usuário e tipo de autenticação não mudam. Para trocar, apague e crie de novo."
                            : "Na autenticação por usuário e senha, a senha é gerada e mostrada uma única vez."}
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

    const planLabels = { [NONE]: "Plano do tenant", ...plans.labels }
    const didLabels = { [NONE]: "Nenhum", ...dids.labels }

    return (
        <form onSubmit={handleSubmit(onSubmit)} className="contents" noValidate>
            <DialogScrollArea>
                <FieldGroup className="in-data-[has-overflow-y]:pr-3">
                    <div className="grid grid-cols-[1fr_6rem] gap-3">
                        <FormTextField
                            control={control}
                            name="username"
                            label="Usuário"
                            placeholder="1001"
                            disabled={account !== null}
                        />
                        <FormTextField
                            control={control}
                            name="areaCode"
                            label="DDD"
                            inputMode="numeric"
                            placeholder="11"
                        />
                    </div>
                    <FormSelectField
                        control={control}
                        name="authType"
                        label="Autenticação"
                        options={sipAuthTypes}
                        labels={sipAuthTypeLabels}
                        disabled={account !== null}
                    />
                    {authType === "ip" ? (
                        <FormTextareaField
                            control={control}
                            name="addresses"
                            label="IPs autorizados"
                            placeholder={"203.0.113.10\n203.0.113.11"}
                            description="Um por linha ou separados por vírgula. A lista inteira é substituída ao salvar."
                        />
                    ) : null}
                    <div className="grid grid-cols-2 gap-3">
                        <FormTextField
                            control={control}
                            name="maxInbound"
                            label="Canais de entrada"
                            inputMode="numeric"
                            placeholder="Padrão do tenant"
                        />
                        <FormTextField
                            control={control}
                            name="maxOutbound"
                            label="Canais de saída"
                            inputMode="numeric"
                            placeholder="Padrão do tenant"
                        />
                    </div>
                    <FormSelectField
                        control={control}
                        name="routePlanId"
                        label="Plano de rotas"
                        options={[NONE, ...plans.ids]}
                        labels={planLabels}
                        disabled={plans.loading}
                        description="Vazio usa o plano do tenant."
                    />
                    <FormSelectField
                        control={control}
                        name="callerIdDidId"
                        label="DID de caller ID"
                        options={[NONE, ...dids.ids]}
                        labels={didLabels}
                        disabled={dids.loading}
                        description="Número que aparece como origem nas chamadas de saída."
                    />
                    <FormSwitchField
                        control={control}
                        name="allowExternalCallerId"
                        label="Permitir caller ID externo"
                        description="Deixa a conta enviar um número de origem que não é um DID do tenant."
                    />
                    {isSuperAdmin ? (
                        <FormTextareaField
                            control={control}
                            name="internalNote"
                            label="Observação interna"
                            description="Só a equipe do provedor vê. A empresa cliente não."
                            placeholder="Ex: contrato negociado, contato do responsável..."
                        />
                    ) : null}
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

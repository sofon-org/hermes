// Dialog de criar e editar tronco (react-hook-form + zod). Usuário, realm e senha só aparecem no tipo REGISTER.
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm, useWatch } from "react-hook-form"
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
    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="flex max-h-[90vh] flex-col overflow-hidden! sm:max-w-lg">
                <DialogHeader>
                    <DialogTitle>{trunk ? "Editar tronco" : "Novo tronco"}</DialogTitle>
                    <DialogDescription>
                        {trunk
                            ? "Mudar usuário ou realm exige a senha de novo. Senha vazia mantém a atual."
                            : "Operadora por onde as chamadas de saída saem e as de entrada chegam."}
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
                    <FormTextField control={control} name="name" label="Nome" placeholder="Ex: Operadora X" />
                    <FormSelectField
                        control={control}
                        name="authType"
                        label="Autenticação"
                        options={trunkAuthTypes}
                        labels={trunkAuthTypeLabels}
                    />
                    <div className="grid grid-cols-[1fr_6rem_6rem] gap-3">
                        <FormTextField control={control} name="host" label="Host" placeholder="IP ou hostname" />
                        <FormTextField control={control} name="port" label="Porta" inputMode="numeric" />
                        <FormSelectField
                            control={control}
                            name="transport"
                            label="Transporte"
                            options={trunkTransports}
                            labels={trunkTransportLabels}
                        />
                    </div>
                    {authType === "register" ? (
                        <>
                            <FormTextField control={control} name="username" label="Usuário" autoComplete="off" />
                            <FormTextField
                                control={control}
                                name="authRealm"
                                label="Realm"
                                description="Domínio da operadora no desafio de autenticação."
                            />
                            <FormTextField
                                control={control}
                                name="password"
                                label="Senha"
                                type="password"
                                autoComplete="new-password"
                                description={trunk ? "Deixe em branco para manter a senha atual." : undefined}
                            />
                        </>
                    ) : null}
                    <FormSelectField
                        control={control}
                        name="numberFormat"
                        label="Formato do número"
                        options={trunkNumberFormats}
                        labels={trunkNumberFormatLabels}
                        description="Como a operadora espera receber o número de destino."
                    />
                    <FormTextField
                        control={control}
                        name="techPrefix"
                        label="Prefixo técnico"
                        inputMode="numeric"
                        description="Dígitos colados antes do número, se a operadora exigir. Opcional."
                    />
                    <FormTextField
                        control={control}
                        name="inboundAddress"
                        label="IP de entrada"
                        description="IP de onde a operadora envia as chamadas. Vazio usa o próprio host, quando for IP."
                    />
                    {trunk ? (
                        <FormSelectField
                            control={control}
                            name="status"
                            label="Status"
                            options={trunkStatuses}
                            labels={trunkStatusLabels}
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

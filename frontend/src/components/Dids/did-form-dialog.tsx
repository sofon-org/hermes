// Dialog de criar, editar e atribuir DID (react-hook-form + zod). Criar sem tenant coloca o número em estoque. Editar só
// troca o destino. Atribuir (DID em estoque) escolhe o tenant e o destino.
import { zodResolver } from "@hookform/resolvers/zod"
import { useEffect, useRef } from "react"
import { useForm, useWatch } from "react-hook-form"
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
import {
    type DidForm,
    type DidFormInput,
    didDestinationLabels,
    didDestinationTypes,
    didFormSchema,
    didToForm,
    isStock,
    STOCK,
} from "@/hooks/use-dids"
import { useSipAccountOptions } from "@/hooks/use-sip-accounts"
import type { DidFormDialogProps } from "./types"

type Mode = "create" | "edit" | "assign"

const copy: Record<Mode, { title: string; description: string }> = {
    create: {
        title: "Novo DID",
        description: "Número E.164. Sem tenant, o número fica em estoque (livre, sem destino).",
    },
    edit: {
        title: "Editar destino do DID",
        description: "Só o destino muda. Para outro tenant, devolva o DID ao estoque e atribua de novo.",
    },
    assign: { title: "Atribuir DID a um tenant", description: "Escolha o tenant e para onde as chamadas vão." },
}

export function DidFormDialog(props: DidFormDialogProps) {
    const { open, onOpenChange, did } = props
    const mode: Mode = did === null ? "create" : did.tenantId ? "edit" : "assign"
    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="flex max-h-[90vh] flex-col overflow-hidden! sm:max-w-lg">
                <DialogHeader>
                    <DialogTitle>{copy[mode].title}</DialogTitle>
                    <DialogDescription>{copy[mode].description}</DialogDescription>
                </DialogHeader>
                <DidFormBody {...props} />
            </DialogContent>
        </Dialog>
    )
}

// Montado só com o dialog aberto, então cada abertura começa com o formulário limpo.
function DidFormBody(props: DidFormDialogProps) {
    const { onOpenChange, did, tenantLabels } = props
    const assigning = did !== null && !did.tenantId
    const {
        control,
        handleSubmit,
        setValue,
        setError,
        formState: { isSubmitting },
    } = useForm<DidFormInput, unknown, DidForm>({
        resolver: zodResolver(didFormSchema),
        // atribuir começa sem tenant escolhido (o valor de estoque não vale aqui)
        defaultValues: { ...didToForm(did, props.defaultTenantId, true), ...(assigning ? { tenantId: "" } : {}) },
    })
    const tenantId = useWatch({ control, name: "tenantId" })
    const destinationType = useWatch({ control, name: "destinationType" })
    const stock = isStock(tenantId) && !assigning
    const accounts = useSipAccountOptions(isStock(tenantId) ? null : tenantId || null)
    // criar aceita estoque; atribuir e editar só tenants reais
    const withStock = did === null
    const tenantOptions = withStock ? [STOCK, ...Object.keys(tenantLabels)] : Object.keys(tenantLabels)
    const tenantSelectLabels = withStock ? { [STOCK]: "Em estoque (sem tenant)", ...tenantLabels } : tenantLabels

    // Conta de outro tenant não vale: trocar o tenant limpa a conta escolhida (não roda na abertura).
    const firstTenant = useRef(tenantId)
    useEffect(() => {
        if (tenantId !== firstTenant.current) setValue("destinationSipAccountId", "")
    }, [tenantId, setValue])

    const onSubmit = async (values: DidForm) => {
        if (assigning && isStock(values.tenantId)) {
            setError("tenantId", { message: "Escolha o tenant" })
            return
        }
        const ok = props.did === null ? await props.onCreate(values) : await props.onUpdate(values)
        if (ok) onOpenChange(false)
    }

    return (
        <form onSubmit={handleSubmit(onSubmit)} className="contents" noValidate>
            <DialogScrollArea>
                <FieldGroup className="in-data-[has-overflow-y]:pr-3">
                    <FormTextField
                        control={control}
                        name="number"
                        label="Número"
                        placeholder="5511912345678"
                        inputMode="numeric"
                        description="E.164 sem o +, com o 55 do país."
                        disabled={did !== null}
                    />
                    <FormSelectField
                        control={control}
                        name="tenantId"
                        label="Tenant"
                        options={tenantOptions}
                        labels={tenantSelectLabels}
                        placeholder="Escolha o tenant"
                        disabled={did !== null && !assigning}
                    />
                    {stock ? null : (
                        <FormSelectField
                            control={control}
                            name="destinationType"
                            label="Destino"
                            options={didDestinationTypes}
                            labels={didDestinationLabels}
                        />
                    )}
                    {stock ? null : destinationType === "sip_account" ? (
                        <FormComboboxField
                            control={control}
                            name="destinationSipAccountId"
                            label="Conta SIP"
                            searchPlaceholder="Buscar conta SIP..."
                            emptyText="Nenhuma conta encontrada."
                            options={accounts.ids}
                            labels={accounts.labels}
                            placeholder={
                                !tenantId
                                    ? "Escolha o tenant antes"
                                    : accounts.loading
                                      ? "Carregando..."
                                      : "Escolha a conta"
                            }
                            disabled={!tenantId || accounts.loading}
                            description={
                                tenantId && !accounts.loading && accounts.ids.length === 0
                                    ? "Este tenant ainda não tem contas SIP."
                                    : undefined
                            }
                        />
                    ) : (
                        <div className="grid grid-cols-[1fr_6rem] gap-3">
                            <FormTextField
                                control={control}
                                name="destinationAddress"
                                label="IP do PABX"
                                placeholder="203.0.113.10"
                            />
                            <FormTextField
                                control={control}
                                name="destinationPort"
                                label="Porta"
                                inputMode="numeric"
                                placeholder="5060"
                            />
                        </div>
                    )}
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

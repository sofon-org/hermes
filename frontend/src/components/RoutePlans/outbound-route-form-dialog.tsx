// Dialog de criar e editar rota de saída (react-hook-form + zod): nome, prefixo, grupo de tronco e prioridade.
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { FormSelectField } from "@/components/form/form-select-field"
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
import { type OutboundRouteForm, outboundRouteFormSchema, outboundRouteToForm } from "@/hooks/use-outbound-routes"
import { useAllTrunkGroups } from "@/hooks/use-trunk-groups"
import type { OutboundRouteFormDialogProps } from "./types"

export function OutboundRouteFormDialog(props: OutboundRouteFormDialogProps) {
    const { open, onOpenChange, route } = props
    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-md">
                <DialogHeader>
                    <DialogTitle>{route ? "Editar rota" : "Nova rota"}</DialogTitle>
                    <DialogDescription>Números que começam com o prefixo saem pelo grupo de tronco.</DialogDescription>
                </DialogHeader>
                <OutboundRouteFormBody {...props} />
            </DialogContent>
        </Dialog>
    )
}

function OutboundRouteFormBody(props: OutboundRouteFormDialogProps) {
    const { onOpenChange, route } = props
    const { groups, loading } = useAllTrunkGroups()
    const {
        control,
        handleSubmit,
        formState: { isSubmitting },
    } = useForm<OutboundRouteForm>({
        resolver: zodResolver(outboundRouteFormSchema),
        defaultValues: outboundRouteToForm(route),
    })

    const groupLabels = Object.fromEntries(groups.map((group) => [group.id, group.name]))

    const onSubmit = async (values: OutboundRouteForm) => {
        const ok = props.route === null ? await props.onCreate(values) : await props.onUpdate(values)
        if (ok) onOpenChange(false)
    }

    return (
        <form onSubmit={handleSubmit(onSubmit)} className="contents" noValidate>
            <FieldGroup>
                <FormTextField control={control} name="name" label="Nome" placeholder="Ex: Brasil fixo" />
                <FormTextField
                    control={control}
                    name="prefix"
                    label="Prefixo"
                    inputMode="numeric"
                    placeholder="Ex: 55"
                    description="E.164 sem o +. O prefixo mais longo vence. Vazio casa com qualquer número."
                />
                <FormSelectField
                    control={control}
                    name="trunkGroupId"
                    label="Grupo de tronco"
                    options={groups.map((group) => group.id)}
                    labels={groupLabels}
                    placeholder={loading ? "Carregando..." : "Escolha o grupo"}
                    disabled={loading}
                />
                <FormTextField
                    control={control}
                    name="priority"
                    label="Prioridade"
                    inputMode="numeric"
                    description="De 0 a 1000."
                />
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

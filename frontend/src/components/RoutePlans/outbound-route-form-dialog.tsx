// Dialog de criar e editar rota de saída (react-hook-form + zod): nome, prefixo, grupo de tronco e prioridade.
import { zodResolver } from "@hookform/resolvers/zod"
import { PlusIcon } from "lucide-react"
import { useState } from "react"
import { useForm } from "react-hook-form"
import { FormSelectField } from "@/components/form/form-select-field"
import { FormTextField } from "@/components/form/form-text-field"
import { TrunkGroupFormDialog } from "@/components/TrunkGroups/trunk-group-form-dialog"
import { Button } from "@/components/ui/button"
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog"
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field"
import { type OutboundRouteForm, outboundRouteFormSchema, outboundRouteToForm } from "@/hooks/use-outbound-routes"
import type { TrunkGroupForm } from "@/hooks/use-trunk-groups"
import { useAllTrunkGroups, useCreateTrunkGroup } from "@/hooks/use-trunk-groups"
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
    const createTrunkGroup = useCreateTrunkGroup()
    const [groupDialogOpen, setGroupDialogOpen] = useState(false)
    const {
        control,
        handleSubmit,
        setValue,
        formState: { isSubmitting },
    } = useForm<OutboundRouteForm>({
        resolver: zodResolver(outboundRouteFormSchema),
        defaultValues: outboundRouteToForm(route),
    })

    const noGroups = !loading && groups.length === 0
    const groupLabels = Object.fromEntries(groups.map((group) => [group.id, group.name]))

    const onSubmit = async (values: OutboundRouteForm) => {
        const ok = props.route === null ? await props.onCreate(values) : await props.onUpdate(values)
        if (ok) onOpenChange(false)
    }

    // Cria o grupo sem sair da rota e já o deixa selecionado.
    const onCreateGroup = async (values: TrunkGroupForm) => {
        const created = await createTrunkGroup(values)
        if (created) setValue("trunkGroupId", created.id, { shouldValidate: true })
        return created !== null
    }

    return (
        <>
            <form onSubmit={handleSubmit(onSubmit)} className="contents" noValidate>
                <FieldGroup>
                    <FormTextField control={control} name="name" label="Nome" placeholder="Ex: Brasil fixo" />
                    <div className="grid grid-cols-[1fr_7rem] gap-3">
                        <FormTextField
                            control={control}
                            name="prefix"
                            label="Prefixo"
                            inputMode="numeric"
                            placeholder="Ex: 5511"
                        />
                        <FormTextField control={control} name="priority" label="Prioridade" inputMode="numeric" />
                    </div>
                    <div className="text-muted-foreground -mt-2 space-y-2 text-xs/relaxed">
                        <p>
                            <span className="text-foreground font-medium">Prefixo.</span> Como o número começa, sem +.
                            <br />
                            Ex: 55 (Brasil), 5511 (SP), 55119 (celulares de SP).
                            <br />O mais longo vence. Vazio vale para qualquer número.
                        </p>
                        <p>
                            <span className="text-foreground font-medium">Prioridade.</span> Desempata o mesmo prefixo.
                            <br />A maior vence (0 a 1000).
                        </p>
                    </div>
                    {noGroups ? (
                        <Field>
                            <FieldLabel>Grupo de tronco</FieldLabel>
                            <Button type="button" variant="outline" onClick={() => setGroupDialogOpen(true)}>
                                <PlusIcon /> Criar o primeiro grupo
                            </Button>
                        </Field>
                    ) : (
                        <FormSelectField
                            control={control}
                            name="trunkGroupId"
                            label="Grupo de tronco"
                            options={groups.map((group) => group.id)}
                            labels={groupLabels}
                            placeholder={loading ? "Carregando..." : "Escolha o grupo"}
                            disabled={loading}
                            action={
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="icon"
                                    aria-label="Novo grupo de tronco"
                                    title="Novo grupo de tronco"
                                    onClick={() => setGroupDialogOpen(true)}
                                >
                                    <PlusIcon />
                                </Button>
                            }
                        />
                    )}
                </FieldGroup>
                <DialogFooter>
                    <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={isSubmitting}>
                        Cancelar
                    </Button>
                    <Button type="submit" disabled={isSubmitting || noGroups}>
                        {isSubmitting ? "Salvando..." : "Salvar"}
                    </Button>
                </DialogFooter>
            </form>
            <TrunkGroupFormDialog
                open={groupDialogOpen}
                onOpenChange={setGroupDialogOpen}
                group={null}
                onCreate={onCreateGroup}
            />
        </>
    )
}

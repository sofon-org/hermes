// Dialog de bloquear um destino (react-hook-form + zod): prefixo e descrição. Não há edição, a API só cria e apaga.
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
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
import {
    type BlockedDestinationForm,
    blockedDestinationFormSchema,
    emptyBlockedDestinationForm,
} from "@/hooks/use-blocked-destinations"
import type { BlockedDestinationFormDialogProps } from "./types"

export function BlockedDestinationFormDialog(props: BlockedDestinationFormDialogProps) {
    const { open, onOpenChange } = props
    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-md">
                <DialogHeader>
                    <DialogTitle>Bloquear destino</DialogTitle>
                    <DialogDescription>
                        Nenhuma chamada de saída completa para números com este prefixo.
                    </DialogDescription>
                </DialogHeader>
                <BlockedDestinationFormBody {...props} />
            </DialogContent>
        </Dialog>
    )
}

function BlockedDestinationFormBody({ onOpenChange, onCreate }: BlockedDestinationFormDialogProps) {
    const {
        control,
        handleSubmit,
        formState: { isSubmitting },
    } = useForm<BlockedDestinationForm>({
        resolver: zodResolver(blockedDestinationFormSchema),
        defaultValues: emptyBlockedDestinationForm,
    })

    const onSubmit = async (values: BlockedDestinationForm) => {
        if (await onCreate(values)) onOpenChange(false)
    }

    return (
        <form onSubmit={handleSubmit(onSubmit)} className="contents" noValidate>
            <FieldGroup>
                <FormTextField
                    control={control}
                    name="prefix"
                    label="Prefixo"
                    inputMode="numeric"
                    placeholder="Ex: 55900"
                    description="E.164 sem o +, só dígitos."
                />
                <FormTextField
                    control={control}
                    name="description"
                    label="Descrição"
                    placeholder="Ex: Serviços premium"
                />
            </FieldGroup>
            <DialogFooter>
                <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={isSubmitting}>
                    Cancelar
                </Button>
                <Button type="submit" disabled={isSubmitting}>
                    {isSubmitting ? "Salvando..." : "Bloquear"}
                </Button>
            </DialogFooter>
        </form>
    )
}

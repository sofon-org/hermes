// Dialog de criar e renomear plano de rota (react-hook-form + zod): só o nome.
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
import { type RoutePlanForm, routePlanFormSchema, routePlanToForm } from "@/hooks/use-route-plans"
import type { RoutePlanFormDialogProps } from "./types"

export function RoutePlanFormDialog(props: RoutePlanFormDialogProps) {
    const { open, onOpenChange, plan } = props
    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-md">
                <DialogHeader>
                    <DialogTitle>{plan ? "Renomear plano" : "Novo plano de rotas"}</DialogTitle>
                    <DialogDescription>
                        {plan
                            ? "As rotas do plano não mudam."
                            : "Depois de criar, adicione as rotas no detalhe do plano."}
                    </DialogDescription>
                </DialogHeader>
                <RoutePlanFormBody {...props} />
            </DialogContent>
        </Dialog>
    )
}

function RoutePlanFormBody(props: RoutePlanFormDialogProps) {
    const { onOpenChange, plan } = props
    const {
        control,
        handleSubmit,
        formState: { isSubmitting },
    } = useForm<RoutePlanForm>({ resolver: zodResolver(routePlanFormSchema), defaultValues: routePlanToForm(plan) })

    const onSubmit = async (values: RoutePlanForm) => {
        const ok = props.plan === null ? await props.onCreate(values) : await props.onUpdate(values)
        if (ok) onOpenChange(false)
    }

    return (
        <form onSubmit={handleSubmit(onSubmit)} className="contents" noValidate>
            <FieldGroup>
                <FormTextField control={control} name="name" label="Nome" placeholder="Ex: Padrao" />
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

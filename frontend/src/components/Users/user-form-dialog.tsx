// Dialog de criar e editar usuário (react-hook-form + zod): nome, e-mail e os DIDs e contas SIP que ele enxerga.
import { zodResolver } from "@hookform/resolvers/zod"
import { Controller, useForm, useWatch } from "react-hook-form"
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
import { useAuth } from "@/hooks/use-auth"
import { useDidOptions } from "@/hooks/use-dids"
import { useSipAccountOptions } from "@/hooks/use-sip-accounts"
import {
    type User,
    type UserForm,
    userFormSchema,
    userRoleLabels,
    userRoleOptions,
    userToForm,
} from "@/hooks/use-users"
import { ScopeChecklist } from "./scope-checklist"

type UserFormDialogProps = {
    open: boolean
    onOpenChange: (open: boolean) => void
    tenantId: string
    user: User | null
    onSubmit: (form: UserForm) => Promise<boolean>
}

export function UserFormDialog(props: UserFormDialogProps) {
    const { open, onOpenChange, user } = props
    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="flex max-h-[90vh] flex-col overflow-hidden! sm:max-w-lg">
                <DialogHeader>
                    <DialogTitle>{user ? "Editar usuário" : "Novo usuário"}</DialogTitle>
                    <DialogDescription>
                        {user
                            ? "O e-mail não muda. O usuário vê só o que estiver marcado."
                            : "A senha é gerada e mostrada uma única vez. O usuário vê só o que estiver marcado."}
                    </DialogDescription>
                </DialogHeader>
                <UserFormBody {...props} />
            </DialogContent>
        </Dialog>
    )
}

// Montado só com o dialog aberto, então cada abertura começa com o formulário limpo.
function UserFormBody({ onOpenChange, tenantId, user, onSubmit }: UserFormDialogProps) {
    const { isSuperAdmin } = useAuth()
    const dids = useDidOptions(tenantId)
    const accounts = useSipAccountOptions(tenantId)
    const {
        control,
        handleSubmit,
        formState: { isSubmitting },
    } = useForm<UserForm>({ resolver: zodResolver(userFormSchema), defaultValues: userToForm(user, isSuperAdmin) })

    const role = useWatch({ control, name: "role" })

    const submit = async (values: UserForm) => {
        if (await onSubmit(values)) onOpenChange(false)
    }

    return (
        <form onSubmit={handleSubmit(submit)} className="contents" noValidate>
            <DialogScrollArea>
                <FieldGroup className="in-data-[has-overflow-y]:pr-3">
                    <FormTextField control={control} name="name" label="Nome" placeholder="Maria Souza" />
                    <FormTextField
                        control={control}
                        name="email"
                        label="E-mail"
                        placeholder="maria@empresa.com.br"
                        autoComplete="off"
                        disabled={user !== null}
                    />
                    {isSuperAdmin && user === null ? (
                        <FormSelectField
                            control={control}
                            name="role"
                            label="Papel"
                            options={userRoleOptions}
                            labels={userRoleLabels}
                            description="Administrador vê tudo do tenant e cria usuários. Usuário vê só o que estiver marcado."
                        />
                    ) : null}
                    {role === "user" ? (
                        <>
                            <Controller
                                control={control}
                                name="sipAccountIds"
                                render={({ field }) => (
                                    <ScopeChecklist
                                        title="Contas SIP"
                                        emptyText="Este tenant ainda não tem contas SIP."
                                        ids={accounts.ids}
                                        labels={accounts.labels}
                                        value={field.value}
                                        onChange={field.onChange}
                                    />
                                )}
                            />
                            <Controller
                                control={control}
                                name="didIds"
                                render={({ field }) => (
                                    <ScopeChecklist
                                        title="DIDs"
                                        emptyText="Este tenant ainda não tem DIDs."
                                        ids={dids.ids}
                                        labels={dids.labels}
                                        value={field.value}
                                        onChange={field.onChange}
                                    />
                                )}
                            />
                        </>
                    ) : null}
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
                <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                    Cancelar
                </Button>
                <Button type="submit" disabled={isSubmitting}>
                    {isSubmitting ? "Salvando..." : "Salvar"}
                </Button>
            </DialogFooter>
        </form>
    )
}

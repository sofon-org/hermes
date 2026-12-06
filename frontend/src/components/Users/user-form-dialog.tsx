// Dialog de criar e editar usuário (react-hook-form + zod): nome, e-mail e os DIDs e contas SIP que ele enxerga.
import { zodResolver } from "@hookform/resolvers/zod"
import { Controller, useForm, useWatch } from "react-hook-form"
import { useTranslation } from "react-i18next"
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
    // null = administrador do sistema (sem empresa, sem escopo de DIDs e contas)
    tenantId: string | null
    user: User | null
    onSubmit: (form: UserForm) => Promise<boolean>
}

export function UserFormDialog(props: UserFormDialogProps) {
    const { open, onOpenChange, user } = props
    const { t } = useTranslation("users")
    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="flex max-h-[90vh] flex-col overflow-hidden! sm:max-w-lg">
                <DialogHeader>
                    <DialogTitle>
                        {user ? t("form.titleEdit") : t(props.tenantId ? "form.titleNew" : "form.titleNewAdmin")}
                    </DialogTitle>
                    <DialogDescription>
                        {user
                            ? t("form.descriptionEdit")
                            : t(props.tenantId ? "form.descriptionNew" : "form.descriptionNewAdmin")}
                    </DialogDescription>
                </DialogHeader>
                <UserFormBody {...props} />
            </DialogContent>
        </Dialog>
    )
}

// Montado só com o dialog aberto, então cada abertura começa com o formulário limpo.
function UserFormBody({ onOpenChange, tenantId, user, onSubmit }: UserFormDialogProps) {
    const { t } = useTranslation("users")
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
                    <FormTextField
                        control={control}
                        name="name"
                        label={t("form.name")}
                        placeholder={t("form.namePlaceholder")}
                    />
                    <FormTextField
                        control={control}
                        name="email"
                        label={t("form.email")}
                        placeholder={t("form.emailPlaceholder")}
                        autoComplete="off"
                        disabled={user !== null}
                    />
                    {isSuperAdmin && user === null && tenantId ? (
                        <FormSelectField
                            control={control}
                            name="role"
                            label={t("form.role")}
                            options={userRoleOptions}
                            labels={userRoleLabels()}
                            description={t("form.roleDescription")}
                        />
                    ) : null}
                    {tenantId && role === "user" ? (
                        <>
                            <Controller
                                control={control}
                                name="sipAccountIds"
                                render={({ field }) => (
                                    <ScopeChecklist
                                        title={t("form.sipAccounts")}
                                        emptyText={t("form.sipAccountsEmpty")}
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
                                        title={t("form.dids")}
                                        emptyText={t("form.didsEmpty")}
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
                            label={t("form.internalNote")}
                            description={t("form.internalNoteDescription")}
                            placeholder={t("form.internalNotePlaceholder")}
                        />
                    ) : null}
                </FieldGroup>
            </DialogScrollArea>
            <DialogFooter>
                <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                    {t("form.cancel")}
                </Button>
                <Button type="submit" disabled={isSubmitting}>
                    {isSubmitting ? t("form.saving") : t("form.save")}
                </Button>
            </DialogFooter>
        </form>
    )
}

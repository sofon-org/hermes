// Dialog de bloquear um destino (react-hook-form + zod): prefixo e descrição. Não há edição, a API só cria e apaga.
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { useTranslation } from "react-i18next"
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
    const { t } = useTranslation("blockedDestinations")
    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-md">
                <DialogHeader>
                    <DialogTitle>{t("dialog.title")}</DialogTitle>
                    <DialogDescription>{t("dialog.description")}</DialogDescription>
                </DialogHeader>
                <BlockedDestinationFormBody {...props} />
            </DialogContent>
        </Dialog>
    )
}

function BlockedDestinationFormBody({ onOpenChange, onCreate }: BlockedDestinationFormDialogProps) {
    const { t } = useTranslation("blockedDestinations")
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
                    label={t("dialog.prefix")}
                    inputMode="numeric"
                    placeholder={t("dialog.prefixPlaceholder")}
                    description={t("dialog.prefixDescription")}
                />
                <FormTextField
                    control={control}
                    name="description"
                    label={t("dialog.descriptionField")}
                    placeholder={t("dialog.descriptionPlaceholder")}
                />
            </FieldGroup>
            <DialogFooter>
                <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={isSubmitting}>
                    {t("dialog.cancel")}
                </Button>
                <Button type="submit" disabled={isSubmitting}>
                    {isSubmitting ? t("dialog.saving") : t("dialog.submit")}
                </Button>
            </DialogFooter>
        </form>
    )
}

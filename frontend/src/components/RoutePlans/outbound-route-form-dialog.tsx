// Dialog de criar e editar rota de saída (react-hook-form + zod): nome, prefixo, grupo de tronco e prioridade.
import { zodResolver } from "@hookform/resolvers/zod"
import { PlusIcon } from "lucide-react"
import { useState } from "react"
import { useForm } from "react-hook-form"
import { useTranslation } from "react-i18next"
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
    const { t } = useTranslation("routePlans")
    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-md">
                <DialogHeader>
                    <DialogTitle>{route ? t("routeDialog.titleEdit") : t("routeDialog.titleNew")}</DialogTitle>
                    <DialogDescription>{t("routeDialog.description")}</DialogDescription>
                </DialogHeader>
                <OutboundRouteFormBody {...props} />
            </DialogContent>
        </Dialog>
    )
}

function OutboundRouteFormBody(props: OutboundRouteFormDialogProps) {
    const { onOpenChange, route } = props
    const { t } = useTranslation("routePlans")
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
                    <FormTextField
                        control={control}
                        name="name"
                        label={t("routeDialog.name")}
                        placeholder={t("routeDialog.namePlaceholder")}
                    />
                    <div className="grid grid-cols-[1fr_7rem] gap-3">
                        <FormTextField
                            control={control}
                            name="prefix"
                            label={t("routeDialog.prefix")}
                            inputMode="numeric"
                            placeholder={t("routeDialog.prefixPlaceholder")}
                        />
                        <FormTextField
                            control={control}
                            name="priority"
                            label={t("routeDialog.priority")}
                            inputMode="numeric"
                        />
                    </div>
                    <div className="text-muted-foreground -mt-2 space-y-2 text-xs/relaxed">
                        <p>
                            <span className="text-foreground font-medium">{t("routeDialog.prefixHelpTitle")}</span>{" "}
                            {t("routeDialog.prefixHelp1")}
                            <br />
                            {t("routeDialog.prefixHelp2")}
                            <br />
                            {t("routeDialog.prefixHelp3")}
                        </p>
                        <p>
                            <span className="text-foreground font-medium">{t("routeDialog.priorityHelpTitle")}</span>{" "}
                            {t("routeDialog.priorityHelp1")}
                            <br />
                            {t("routeDialog.priorityHelp2")}
                        </p>
                    </div>
                    {noGroups ? (
                        <Field>
                            <FieldLabel>{t("routeDialog.group")}</FieldLabel>
                            <Button type="button" variant="outline" onClick={() => setGroupDialogOpen(true)}>
                                <PlusIcon /> {t("routeDialog.createFirstGroup")}
                            </Button>
                        </Field>
                    ) : (
                        <FormSelectField
                            control={control}
                            name="trunkGroupId"
                            label={t("routeDialog.group")}
                            options={groups.map((group) => group.id)}
                            labels={groupLabels}
                            placeholder={loading ? t("routeDialog.loading") : t("routeDialog.chooseGroup")}
                            disabled={loading}
                            action={
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="icon"
                                    aria-label={t("routeDialog.newGroup")}
                                    title={t("routeDialog.newGroup")}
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
                        {t("routeDialog.cancel")}
                    </Button>
                    <Button type="submit" disabled={isSubmitting || noGroups}>
                        {isSubmitting ? t("routeDialog.saving") : t("routeDialog.save")}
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
